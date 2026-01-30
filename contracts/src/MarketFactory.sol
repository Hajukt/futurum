// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {LMSRMarket} from "./LMSRMarket.sol";

/**
 * @title MarketFactory
 * @notice Two-step market creation: buy credits, then redeem
 * @dev Like AWS credits — prepay FUT, consume when ready
 *
 * Step A: Buy Credits
 *   user.approve(factory, futAmount)
 *   factory.buyCredits(n)
 *   → FUT transferred to treasury
 *   → n MarketCredits minted to user
 *
 * Step B: Redeem Credit (Configure + Create)
 *   factory.redeemCredit(params)
 *   → 1 MarketCredit burned
 *   → LMSRMarket deployed
 *   → MarketAdminNFT minted to user
 *
 * Benefits:
 * - Clean UX: configure first, then create
 * - Draft mode: prepare markets off-chain before committing
 * - Refunds: unused credits can be refunded
 * - Enterprise: prepay and consume model
 */
contract MarketFactory is Ownable {
    // ─────────────────────────────────────────────────────────────────────
    // State
    // ─────────────────────────────────────────────────────────────────────

    /// @notice FUT Token contract
    address public immutable futToken;

    /// @notice Market Credit token contract (ERC1155)
    address public creditToken;

    /// @notice Market Admin NFT contract
    address public adminNFT;

    /// @notice Employee Credit Token contract (ERC1155)
    address public employeeCreditToken;

    /// @notice Treasury address (receives FUT payments)
    address public treasury;

    /// @notice Price per credit in FUT (18 decimals)
    uint256 public creditPriceFut;

    /// @notice All created markets
    address[] public markets;

    /// @notice Market ID => Market address
    mapping(uint256 => address) public marketById;

    /// @notice Whether operations are paused
    bool public paused;

    /// @notice Total FUT collected (all time)
    uint256 public totalFutCollected;

    /// @notice Total credits sold (all time)
    uint256 public totalCreditsSold;

    /// @notice Total markets created (all time)
    uint256 public totalMarketsCreated;

    // ─────────────────────────────────────────────────────────────────────
    // Events
    // ─────────────────────────────────────────────────────────────────────

    event CreditsPurchased(
        address indexed buyer,
        uint256 amount,
        uint256 futPaid
    );
    event CreditRedeemed(
        uint256 indexed marketId,
        address indexed marketAddress,
        address indexed admin,
        string question
    );
    event CreditPriceUpdated(uint256 oldPrice, uint256 newPrice);
    event TreasuryUpdated(address indexed oldTreasury, address indexed newTreasury);
    event ContractsUpdated(address creditToken, address adminNFT, address employeeCreditToken);
    event Paused(bool isPaused);
    event CreditsRefunded(address indexed to, uint256 amount, uint256 futReturned);

    // ─────────────────────────────────────────────────────────────────────
    // Errors
    // ─────────────────────────────────────────────────────────────────────

    error FactoryPaused();
    error ZeroAddress();
    error ZeroAmount();
    error TransferFailed();
    error MinTwoOutcomes();
    error InvalidLiquidity();
    error InvalidEndTime();
    error ContractsNotSet();
    error InsufficientCredits();

    // ─────────────────────────────────────────────────────────────────────
    // Constructor
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @param _futToken Address of the FUT token
     * @param _treasury Address to receive FUT payments
     * @param _creditPriceFut Price per credit in FUT (e.g., 1000 * 1e18)
     */
    constructor(
        address _futToken,
        address _treasury,
        uint256 _creditPriceFut
    ) Ownable(msg.sender) {
        if (_futToken == address(0)) revert ZeroAddress();
        if (_treasury == address(0)) revert ZeroAddress();

        futToken = _futToken;
        treasury = _treasury;
        creditPriceFut = _creditPriceFut;
    }

    // ─────────────────────────────────────────────────────────────────────
    // Step A: Buy Credits
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @notice Purchase market creation credits with FUT
     * @param amount Number of credits to buy
     * @dev Caller must have approved this contract to spend FUT
     *
     * Example: buyCredits(3) with creditPriceFut=1000 FUT
     *   → Transfers 3000 FUT from caller to treasury
     *   → Mints 3 MarketCredits to caller
     */
    function buyCredits(uint256 amount) external {
        if (paused) revert FactoryPaused();
        if (amount == 0) revert ZeroAmount();
        if (creditToken == address(0)) revert ContractsNotSet();

        uint256 totalCost = amount * creditPriceFut;

        // Transfer FUT from buyer to treasury
        if (totalCost > 0) {
            bool success = IERC20(futToken).transferFrom(msg.sender, treasury, totalCost);
            if (!success) revert TransferFailed();
            totalFutCollected += totalCost;
        }

        // Mint credits to buyer
        IMarketCredit(creditToken).mint(msg.sender, 1, amount); // creditType = 1 (standard)
        totalCreditsSold += amount;

        emit CreditsPurchased(msg.sender, amount, totalCost);
    }

    /**
     * @notice Get a quote for buying credits
     * @param amount Number of credits
     * @return totalFut Total FUT cost
     */
    function quoteBuyCredits(uint256 amount) external view returns (uint256 totalFut) {
        return amount * creditPriceFut;
    }

    // ─────────────────────────────────────────────────────────────────────
    // Step B: Redeem Credit (Create Market)
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @notice Redeem a credit to create a market
     * @param question The market question
     * @param outcomeLabels Labels for outcomes (e.g., ["Yes", "No"])
     * @param liquidityParameter LMSR liquidity parameter b (18 decimals)
     * @param endTime Unix timestamp when trading closes
     * @param adminRecipient Address to receive the Admin NFT (can be msg.sender)
     * @return marketId The ID of the created market
     * @return marketAddress The address of the deployed LMSRMarket
     *
     * @dev Burns 1 credit from caller, creates market, mints Admin NFT
     */
    function redeemCredit(
        string calldata question,
        string[] calldata outcomeLabels,
        uint256 liquidityParameter,
        uint256 endTime,
        address adminRecipient
    ) external returns (uint256 marketId, address marketAddress) {
        if (paused) revert FactoryPaused();
        if (outcomeLabels.length < 2) revert MinTwoOutcomes();
        if (liquidityParameter == 0) revert InvalidLiquidity();
        if (endTime <= block.timestamp) revert InvalidEndTime();
        if (adminRecipient == address(0)) revert ZeroAddress();
        if (creditToken == address(0) || adminNFT == address(0) || employeeCreditToken == address(0)) {
            revert ContractsNotSet();
        }

        // Check and burn 1 credit from caller
        uint256 balance = IMarketCredit(creditToken).balanceOf(msg.sender, 1);
        if (balance < 1) revert InsufficientCredits();
        IMarketCredit(creditToken).burn(msg.sender, 1, 1);

        // Mint Admin NFT and get market ID
        marketId = IMarketAdminNFT(adminNFT).mint(adminRecipient, question);

        // Deploy the LMSR Market contract
        LMSRMarket market = new LMSRMarket(
            marketId,
            question,
            outcomeLabels,
            liquidityParameter,
            endTime,
            adminNFT,
            employeeCreditToken,
            adminRecipient
        );

        marketAddress = address(market);
        markets.push(marketAddress);
        marketById[marketId] = marketAddress;
        totalMarketsCreated++;

        // Add market as authorized burner on EmployeeCreditToken
        IEmployeeCreditToken(employeeCreditToken).addBurnerFromFactory(marketAddress);

        emit CreditRedeemed(marketId, marketAddress, adminRecipient, question);

        return (marketId, marketAddress);
    }

    // ─────────────────────────────────────────────────────────────────────
    // Refunds (Optional)
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @notice Refund unused credits (owner only)
     * @param to Address to refund
     * @param amount Number of credits to refund
     * @param refundFut FUT amount to return (may be less than original price)
     * @dev Manual refund process for enterprise customers
     */
    function refundCredits(
        address to,
        uint256 amount,
        uint256 refundFut
    ) external onlyOwner {
        if (to == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();

        // Burn credits from user
        IMarketCredit(creditToken).burn(to, 1, amount);

        // Return FUT from treasury (treasury must have approved this contract)
        if (refundFut > 0) {
            bool success = IERC20(futToken).transferFrom(treasury, to, refundFut);
            if (!success) revert TransferFailed();
        }

        emit CreditsRefunded(to, amount, refundFut);
    }

    // ─────────────────────────────────────────────────────────────────────
    // Free Credits (Testing / Partnerships)
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @notice Grant free credits (owner only, for testing/partnerships)
     */
    function grantCredits(address to, uint256 amount) external onlyOwner {
        if (to == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();
        if (creditToken == address(0)) revert ContractsNotSet();

        IMarketCredit(creditToken).mint(to, 1, amount);

        emit CreditsPurchased(to, amount, 0); // 0 FUT paid
    }

    // ─────────────────────────────────────────────────────────────────────
    // Admin Functions
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @notice Set all contract addresses
     */
    function setContracts(
        address _creditToken,
        address _adminNFT,
        address _employeeCreditToken
    ) external onlyOwner {
        if (_creditToken == address(0) || _adminNFT == address(0) || _employeeCreditToken == address(0)) {
            revert ZeroAddress();
        }
        creditToken = _creditToken;
        adminNFT = _adminNFT;
        employeeCreditToken = _employeeCreditToken;
        emit ContractsUpdated(_creditToken, _adminNFT, _employeeCreditToken);
    }

    /**
     * @notice Update the credit price in FUT
     */
    function setCreditPrice(uint256 _priceFut) external onlyOwner {
        uint256 oldPrice = creditPriceFut;
        creditPriceFut = _priceFut;
        emit CreditPriceUpdated(oldPrice, _priceFut);
    }

    /**
     * @notice Update the treasury address
     */
    function setTreasury(address _treasury) external onlyOwner {
        if (_treasury == address(0)) revert ZeroAddress();
        address oldTreasury = treasury;
        treasury = _treasury;
        emit TreasuryUpdated(oldTreasury, _treasury);
    }

    /**
     * @notice Pause/unpause operations
     */
    function setPaused(bool _paused) external onlyOwner {
        paused = _paused;
        emit Paused(_paused);
    }

    /**
     * @notice Recover tokens accidentally sent to this contract
     */
    function recoverTokens(address token, uint256 amount) external onlyOwner {
        IERC20(token).transfer(msg.sender, amount);
    }

    // ─────────────────────────────────────────────────────────────────────
    // View Functions
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @notice Get total number of markets created
     */
    function totalMarkets() external view returns (uint256) {
        return markets.length;
    }

    /**
     * @notice Get market address by index
     */
    function getMarket(uint256 index) external view returns (address) {
        return markets[index];
    }

    /**
     * @notice Get all market addresses
     */
    function getAllMarkets() external view returns (address[] memory) {
        return markets;
    }

    /**
     * @notice Check how many credits a user has
     */
    function creditsOf(address account) external view returns (uint256) {
        if (creditToken == address(0)) return 0;
        return IMarketCredit(creditToken).balanceOf(account, 1);
    }

    /**
     * @notice Check if user can create N markets
     */
    function canCreateMarkets(address account, uint256 count) external view returns (bool) {
        if (creditToken == address(0)) return false;
        return IMarketCredit(creditToken).balanceOf(account, 1) >= count;
    }
}

// ─────────────────────────────────────────────────────────────────────────
// Interfaces
// ─────────────────────────────────────────────────────────────────────────

interface IMarketCredit {
    function mint(address to, uint256 creditType, uint256 amount) external;
    function burn(address from, uint256 creditType, uint256 amount) external;
    function balanceOf(address account, uint256 id) external view returns (uint256);
}

interface IMarketAdminNFT {
    function mint(address to, string calldata question) external returns (uint256);
    function setFactory(address factory) external;
}

interface IEmployeeCreditToken {
    function addBurnerFromFactory(address burner) external;
}
