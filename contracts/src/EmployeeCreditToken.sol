// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC1155} from "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title EmployeeCreditToken
 * @notice ERC1155 non-transferable credits for prediction market forecasting
 * @dev tokenId = marketId — one contract handles all markets
 *
 * Key properties:
 * - Non-transferable (soulbound) — employees cannot trade credits
 * - Mintable only by the admin of a specific market (via MarketAdminNFT)
 * - Burnable by authorized LMSRMarket contracts when trades are submitted
 * - No monetary value — purely a "forecasting budget"
 *
 * Flow:
 * 1. Admin mints credits: mint(marketId, employee, amount)
 * 2. Employee trades: LMSRMarket calls burn(marketId, employee, cost)
 * 3. Credits are consumed, probability updates
 */
contract EmployeeCreditToken is ERC1155, Ownable {
    // ─────────────────────────────────────────────────────────────────────
    // State
    // ─────────────────────────────────────────────────────────────────────

    /// @notice The MarketAdminNFT contract (for checking market ownership)
    address public adminNFT;

    /// @notice The MarketFactory contract (can add burners)
    address public factory;

    /// @notice Authorized burners (LMSRMarket contracts)
    mapping(address => bool) public burners;

    /// @notice Market ID => total credits minted for that market
    mapping(uint256 => uint256) public totalMintedPerMarket;

    /// @notice Market ID => total credits burned for that market
    mapping(uint256 => uint256) public totalBurnedPerMarket;

    // ─────────────────────────────────────────────────────────────────────
    // Events
    // ─────────────────────────────────────────────────────────────────────

    event CreditsMinted(
        uint256 indexed marketId,
        address indexed employee,
        uint256 amount,
        address indexed mintedBy
    );
    event CreditsBurned(
        uint256 indexed marketId,
        address indexed employee,
        uint256 amount,
        string reason
    );
    event BurnerAdded(address indexed burner);
    event BurnerRemoved(address indexed burner);
    event AdminNFTUpdated(address indexed oldNFT, address indexed newNFT);
    event FactoryUpdated(address indexed oldFactory, address indexed newFactory);

    // ─────────────────────────────────────────────────────────────────────
    // Errors
    // ─────────────────────────────────────────────────────────────────────

    error TransfersDisabled();
    error NotMarketAdmin(address caller, uint256 marketId);
    error NotBurner(address caller);
    error NotFactory(address caller);
    error ZeroAddress();
    error ZeroAmount();
    error InsufficientCredits(address employee, uint256 marketId, uint256 required, uint256 available);

    // ─────────────────────────────────────────────────────────────────────
    // Constructor
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @param _adminNFT Address of the MarketAdminNFT contract
     */
    constructor(address _adminNFT) ERC1155("") Ownable(msg.sender) {
        if (_adminNFT == address(0)) revert ZeroAddress();
        adminNFT = _adminNFT;
    }

    // ─────────────────────────────────────────────────────────────────────
    // Admin Setup
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @notice Update the MarketAdminNFT contract address
     */
    function setAdminNFT(address _adminNFT) external onlyOwner {
        if (_adminNFT == address(0)) revert ZeroAddress();
        address oldNFT = adminNFT;
        adminNFT = _adminNFT;
        emit AdminNFTUpdated(oldNFT, _adminNFT);
    }

    /**
     * @notice Set the MarketFactory contract address
     */
    function setFactory(address _factory) external onlyOwner {
        if (_factory == address(0)) revert ZeroAddress();
        address oldFactory = factory;
        factory = _factory;
        emit FactoryUpdated(oldFactory, _factory);
    }

    /**
     * @notice Add an authorized burner (LMSRMarket contract) — owner only
     */
    function addBurner(address burner) external onlyOwner {
        if (burner == address(0)) revert ZeroAddress();
        burners[burner] = true;
        emit BurnerAdded(burner);
    }

    /**
     * @notice Add an authorized burner — factory only
     * @dev Called by MarketFactory when creating new markets
     */
    function addBurnerFromFactory(address burner) external {
        if (msg.sender != factory) revert NotFactory(msg.sender);
        if (burner == address(0)) revert ZeroAddress();
        burners[burner] = true;
        emit BurnerAdded(burner);
    }

    /**
     * @notice Remove an authorized burner
     */
    function removeBurner(address burner) external onlyOwner {
        burners[burner] = false;
        emit BurnerRemoved(burner);
    }

    // ─────────────────────────────────────────────────────────────────────
    // Minting (Market Admin Only)
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @notice Mint forecast credits to an employee for a specific market
     * @param marketId The market these credits are for (= tokenId)
     * @param employee The employee receiving credits
     * @param amount Number of credits to mint
     * @dev Only the holder of MarketAdminNFT(marketId) can call this
     *      Auto-scales market liquidity (b) based on total credits minted
     */
    function mint(
        uint256 marketId,
        address employee,
        uint256 amount
    ) external {
        if (employee == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();

        // Check caller owns the admin NFT for this market
        if (!_isMarketAdmin(msg.sender, marketId)) {
            revert NotMarketAdmin(msg.sender, marketId);
        }

        _mint(employee, marketId, amount, "");
        totalMintedPerMarket[marketId] += amount;

        emit CreditsMinted(marketId, employee, amount, msg.sender);

        // Auto-scale market liquidity based on total credits
        _autoScaleLiquidity(marketId);
    }

    /**
     * @notice Batch mint to multiple employees
     * @param marketId The market these credits are for
     * @param employees Array of employee addresses
     * @param amounts Array of amounts (must match employees length)
     * @dev Auto-scales market liquidity (b) after all mints complete
     */
    function mintBatch(
        uint256 marketId,
        address[] calldata employees,
        uint256[] calldata amounts
    ) external {
        require(employees.length == amounts.length, "Length mismatch");

        if (!_isMarketAdmin(msg.sender, marketId)) {
            revert NotMarketAdmin(msg.sender, marketId);
        }

        for (uint256 i = 0; i < employees.length; i++) {
            if (employees[i] == address(0)) revert ZeroAddress();
            if (amounts[i] == 0) continue;

            _mint(employees[i], marketId, amounts[i], "");
            totalMintedPerMarket[marketId] += amounts[i];

            emit CreditsMinted(marketId, employees[i], amounts[i], msg.sender);
        }

        // Auto-scale market liquidity after batch mint
        _autoScaleLiquidity(marketId);
    }

    /**
     * @notice Owner can mint (for bootstrapping/testing)
     * @dev Auto-scales market liquidity (b) based on total credits minted
     */
    function ownerMint(
        uint256 marketId,
        address employee,
        uint256 amount
    ) external onlyOwner {
        if (employee == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();

        _mint(employee, marketId, amount, "");
        totalMintedPerMarket[marketId] += amount;

        emit CreditsMinted(marketId, employee, amount, msg.sender);

        // Auto-scale market liquidity based on total credits
        _autoScaleLiquidity(marketId);
    }

    // ─────────────────────────────────────────────────────────────────────
    // Burning (Authorized Burners Only)
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @notice Burn credits when employee submits a trade
     * @param marketId The market (tokenId)
     * @param employee The employee whose credits to burn
     * @param amount Number of credits to burn
     * @param reason Why the burn occurred (e.g., "trade_submission")
     * @dev Only authorized burners (LMSRMarket contracts) can call this
     */
    function burn(
        uint256 marketId,
        address employee,
        uint256 amount,
        string calldata reason
    ) external {
        if (!burners[msg.sender]) revert NotBurner(msg.sender);
        if (amount == 0) revert ZeroAmount();

        uint256 balance = balanceOf(employee, marketId);
        if (balance < amount) {
            revert InsufficientCredits(employee, marketId, amount, balance);
        }

        _burn(employee, marketId, amount);
        totalBurnedPerMarket[marketId] += amount;

        emit CreditsBurned(marketId, employee, amount, reason);
    }

    // ─────────────────────────────────────────────────────────────────────
    // Soulbound: Disable Transfers
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @dev Override to make tokens non-transferable (soulbound)
     * Only minting and burning are allowed
     */
    function _update(
        address from,
        address to,
        uint256[] memory ids,
        uint256[] memory values
    ) internal override {
        // Allow minting (from == address(0))
        // Allow burning (to == address(0))
        // Block transfers (from != 0 && to != 0)
        if (from != address(0) && to != address(0)) {
            revert TransfersDisabled();
        }

        super._update(from, to, ids, values);
    }

    /**
     * @dev Disable approval (no point for non-transferable tokens)
     */
    function setApprovalForAll(address, bool) public pure override {
        revert TransfersDisabled();
    }

    // ─────────────────────────────────────────────────────────────────────
    // View Functions
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @notice Get an employee's credits for a specific market
     */
    function creditsOf(
        address employee,
        uint256 marketId
    ) external view returns (uint256) {
        return balanceOf(employee, marketId);
    }

    /**
     * @notice Check if an address is an authorized burner
     */
    function isBurner(address account) external view returns (bool) {
        return burners[account];
    }

    /**
     * @notice Get total credits minted for a market
     */
    function totalMinted(uint256 marketId) external view returns (uint256) {
        return totalMintedPerMarket[marketId];
    }

    /**
     * @notice Get total credits burned for a market
     */
    function totalBurned(uint256 marketId) external view returns (uint256) {
        return totalBurnedPerMarket[marketId];
    }

    /**
     * @notice Get remaining credits in circulation for a market
     */
    function totalCirculating(uint256 marketId) external view returns (uint256) {
        return totalMintedPerMarket[marketId] - totalBurnedPerMarket[marketId];
    }

    // ─────────────────────────────────────────────────────────────────────
    // Internal
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @dev Check if an address is the admin of a specific market
     */
    function _isMarketAdmin(
        address account,
        uint256 marketId
    ) internal view returns (bool) {
        return IMarketAdminNFT(adminNFT).isMarketAdmin(marketId, account);
    }

    /**
     * @dev Auto-scale market liquidity based on total credits minted
     * @param marketId The market to update
     */
    function _autoScaleLiquidity(uint256 marketId) internal {
        if (factory == address(0)) return;
        
        // Get market address from factory
        address marketAddr = IMarketFactory(factory).marketById(marketId);
        if (marketAddr == address(0)) return;
        
        // Call market to auto-scale liquidity based on total credits
        // This will only increase b, never decrease
        try ILMSRMarket(marketAddr).autoScaleLiquidity(totalMintedPerMarket[marketId]) {
            // Success - b was potentially increased
        } catch {
            // Market might not support this function (older markets)
            // Silently continue - this is not critical
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────
// Interfaces
// ─────────────────────────────────────────────────────────────────────────

interface IMarketAdminNFT {
    function isMarketAdmin(uint256 tokenId, address account) external view returns (bool);
    function ownerOf(uint256 tokenId) external view returns (address);
}

interface IMarketFactory {
    function marketById(uint256 marketId) external view returns (address);
}

interface ILMSRMarket {
    function autoScaleLiquidity(uint256 totalCredits) external;
}
