// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC721Enumerable} from "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title Market Admin NFT
 * @notice ERC721 representing ownership and control of a prediction market
 * @dev One NFT = one market. Holder can:
 *      - Set LMSR liquidity parameter
 *      - Mint/burn employee forecasting tokens
 *      - Open/close the market
 *      - Resolve outcomes
 *      - Withdraw unused liquidity
 */
contract MarketAdminNFT is ERC721, ERC721Enumerable, Ownable {
    /// @notice Counter for token IDs (also serves as market IDs)
    uint256 private _nextTokenId;

    /// @notice Whether transfers are enabled (can be disabled for compliance)
    bool public transfersEnabled;

    /// @notice Authorized minter (typically the MarketFactory)
    address public factory;

    /// @notice Metadata for each market
    struct MarketMetadata {
        string question;
        uint256 createdAt;
        bool resolved;
    }

    /// @notice Token ID => Market metadata
    mapping(uint256 => MarketMetadata) public marketMetadata;

    // ─────────────────────────────────────────────────────────────────────
    // Events
    // ─────────────────────────────────────────────────────────────────────

    event MarketNFTMinted(
        uint256 indexed tokenId,
        address indexed admin,
        string question
    );
    event FactoryUpdated(address indexed oldFactory, address indexed newFactory);
    event TransfersToggled(bool enabled);

    // ─────────────────────────────────────────────────────────────────────
    // Errors
    // ─────────────────────────────────────────────────────────────────────

    error NotFactory(address caller);
    error TransfersDisabled();
    error ZeroAddress();
    error TokenDoesNotExist(uint256 tokenId);

    // ─────────────────────────────────────────────────────────────────────
    // Constructor
    // ─────────────────────────────────────────────────────────────────────

    constructor() ERC721("Futurum Market Admin", "FUTADMIN") Ownable(msg.sender) {
        transfersEnabled = true; // Transfers enabled by default
    }

    // ─────────────────────────────────────────────────────────────────────
    // Admin Functions (Owner only)
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @notice Set the factory address (only factory can mint)
     * @param _factory Address of the MarketFactory contract
     */
    function setFactory(address _factory) external onlyOwner {
        if (_factory == address(0)) revert ZeroAddress();
        
        address oldFactory = factory;
        factory = _factory;
        
        emit FactoryUpdated(oldFactory, _factory);
    }

    /**
     * @notice Toggle whether NFT transfers are allowed
     * @param enabled True to enable transfers
     */
    function setTransfersEnabled(bool enabled) external onlyOwner {
        transfersEnabled = enabled;
        emit TransfersToggled(enabled);
    }

    // ─────────────────────────────────────────────────────────────────────
    // Minting (Factory only)
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @notice Mint a new Market Admin NFT
     * @param to Address to receive the NFT (market admin)
     * @param question The market question
     * @return tokenId The ID of the minted NFT (also the market ID)
     */
    function mint(
        address to,
        string calldata question
    ) external returns (uint256 tokenId) {
        if (msg.sender != factory && msg.sender != owner()) {
            revert NotFactory(msg.sender);
        }
        if (to == address(0)) revert ZeroAddress();

        tokenId = _nextTokenId++;
        
        marketMetadata[tokenId] = MarketMetadata({
            question: question,
            createdAt: block.timestamp,
            resolved: false
        });

        _safeMint(to, tokenId);

        emit MarketNFTMinted(tokenId, to, question);
    }

    /**
     * @notice Mark a market as resolved (called by LMSR contract via factory)
     * @param tokenId The market/token ID
     */
    function markResolved(uint256 tokenId) external {
        if (msg.sender != factory && msg.sender != owner()) {
            revert NotFactory(msg.sender);
        }
        if (_ownerOf(tokenId) == address(0)) revert TokenDoesNotExist(tokenId);
        
        marketMetadata[tokenId].resolved = true;
    }

    // ─────────────────────────────────────────────────────────────────────
    // View Functions
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @notice Get the admin (owner) of a market
     * @param tokenId The market/token ID
     * @return The address of the market admin
     */
    function marketAdmin(uint256 tokenId) external view returns (address) {
        return ownerOf(tokenId);
    }

    /**
     * @notice Check if an address is the admin of a specific market
     * @param tokenId The market/token ID
     * @param account The address to check
     */
    function isMarketAdmin(
        uint256 tokenId,
        address account
    ) external view returns (bool) {
        if (_ownerOf(tokenId) == address(0)) return false;
        return ownerOf(tokenId) == account;
    }

    /**
     * @notice Get the total number of markets created
     */
    function totalMarkets() external view returns (uint256) {
        return _nextTokenId;
    }

    /**
     * @notice Get all market IDs owned by an address
     * @param admin The address to query
     * @return Array of token IDs
     */
    function marketsOf(address admin) external view returns (uint256[] memory) {
        uint256 balance = balanceOf(admin);
        uint256[] memory tokens = new uint256[](balance);
        
        for (uint256 i = 0; i < balance; i++) {
            tokens[i] = tokenOfOwnerByIndex(admin, i);
        }
        
        return tokens;
    }

    // ─────────────────────────────────────────────────────────────────────
    // Transfer Restrictions
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @dev Override to enforce transfer restrictions
     */
    function _update(
        address to,
        uint256 tokenId,
        address auth
    ) internal override(ERC721, ERC721Enumerable) returns (address) {
        address from = _ownerOf(tokenId);
        
        // Allow minting (from == address(0)) even if transfers disabled
        if (from != address(0) && !transfersEnabled) {
            revert TransfersDisabled();
        }
        
        return super._update(to, tokenId, auth);
    }

    // ─────────────────────────────────────────────────────────────────────
    // Required Overrides
    // ─────────────────────────────────────────────────────────────────────

    function _increaseBalance(
        address account,
        uint128 value
    ) internal override(ERC721, ERC721Enumerable) {
        super._increaseBalance(account, value);
    }

    function supportsInterface(
        bytes4 interfaceId
    ) public view override(ERC721, ERC721Enumerable) returns (bool) {
        return super.supportsInterface(interfaceId);
    }
}
