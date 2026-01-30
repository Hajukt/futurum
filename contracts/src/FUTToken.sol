// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Burnable} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title FUT Token
 * @notice Protocol token for Futurum prediction markets
 * @dev ERC20 with controlled minting and public burning
 *
 * Token economics:
 * - Used to settle all protocol actions (market creation, liquidity)
 * - Burned on protocol use (deflationary pressure)
 * - Transferable and tradable
 * - USD-anchored pricing (amount calculated via oracle)
 */
contract FUTToken is ERC20, ERC20Burnable, Ownable {
    /// @notice Addresses authorized to mint new tokens
    mapping(address => bool) public minters;

    /// @notice Total tokens burned (for analytics)
    uint256 public totalBurned;

    // ─────────────────────────────────────────────────────────────────────
    // Events
    // ─────────────────────────────────────────────────────────────────────

    event MinterAdded(address indexed account);
    event MinterRemoved(address indexed account);
    event ProtocolBurn(address indexed from, uint256 amount, string reason);

    // ─────────────────────────────────────────────────────────────────────
    // Errors
    // ─────────────────────────────────────────────────────────────────────

    error NotMinter(address account);
    error ZeroAddress();
    error ZeroAmount();

    // ─────────────────────────────────────────────────────────────────────
    // Constructor
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @param initialSupply Initial token supply (in wei, 18 decimals)
     * @param treasury Address to receive initial supply
     */
    constructor(
        uint256 initialSupply,
        address treasury
    ) ERC20("Futurum", "FUT") Ownable(msg.sender) {
        if (treasury == address(0)) revert ZeroAddress();
        
        // Mint initial supply to treasury
        _mint(treasury, initialSupply);
        
        // Owner is a minter by default
        minters[msg.sender] = true;
        emit MinterAdded(msg.sender);
    }

    // ─────────────────────────────────────────────────────────────────────
    // Minter Management (Owner only)
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @notice Add a new minter
     * @param account Address to grant minting rights
     */
    function addMinter(address account) external onlyOwner {
        if (account == address(0)) revert ZeroAddress();
        minters[account] = true;
        emit MinterAdded(account);
    }

    /**
     * @notice Remove a minter
     * @param account Address to revoke minting rights
     */
    function removeMinter(address account) external onlyOwner {
        minters[account] = false;
        emit MinterRemoved(account);
    }

    // ─────────────────────────────────────────────────────────────────────
    // Minting (Minters only)
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @notice Mint new tokens
     * @param to Recipient address
     * @param amount Amount to mint (18 decimals)
     */
    function mint(address to, uint256 amount) external {
        if (!minters[msg.sender]) revert NotMinter(msg.sender);
        if (to == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();
        
        _mint(to, amount);
    }

    // ─────────────────────────────────────────────────────────────────────
    // Protocol Burning
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @notice Burn tokens with a reason (for protocol analytics)
     * @param amount Amount to burn
     * @param reason Why the burn occurred (e.g., "market_creation")
     */
    function protocolBurn(uint256 amount, string calldata reason) external {
        if (amount == 0) revert ZeroAmount();
        
        _burn(msg.sender, amount);
        totalBurned += amount;
        
        emit ProtocolBurn(msg.sender, amount, reason);
    }

    /**
     * @notice Burn tokens from an address (requires allowance)
     * @param from Address to burn from
     * @param amount Amount to burn
     * @param reason Why the burn occurred
     */
    function protocolBurnFrom(
        address from,
        uint256 amount,
        string calldata reason
    ) external {
        if (amount == 0) revert ZeroAmount();
        
        _spendAllowance(from, msg.sender, amount);
        _burn(from, amount);
        totalBurned += amount;
        
        emit ProtocolBurn(from, amount, reason);
    }

    // ─────────────────────────────────────────────────────────────────────
    // View Functions
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @notice Check if an address is a minter
     */
    function isMinter(address account) external view returns (bool) {
        return minters[account];
    }

    /**
     * @notice Get circulating supply (total supply minus burned)
     * @dev Note: totalSupply already excludes burned tokens in ERC20
     *      totalBurned is for analytics only
     */
    function circulatingSupply() external view returns (uint256) {
        return totalSupply();
    }
}
