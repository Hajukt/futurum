// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {FixedPointMath} from "./libraries/FixedPointMath.sol";

/**
 * @title LMSRMarket
 * @notice On-chain LMSR prediction market
 * @dev Implements Robin Hanson's Logarithmic Market Scoring Rule
 *
 * Core formulas:
 * - Cost: C(q) = b × ln(Σ exp(qᵢ / b))
 * - Price: P(i) = exp(qᵢ / b) / Σ exp(qⱼ / b)
 * - Trade cost = C(q_new) - C(q_old)
 *
 * Employees spend EmployeeCreditTokens (ERC1155, tokenId=marketId) to submit trades.
 * Market admin (NFT holder) controls parameters and resolution.
 */
contract LMSRMarket is Ownable, ReentrancyGuard {
    using FixedPointMath for uint256;
    using FixedPointMath for int256;

    // ─────────────────────────────────────────────────────────────────────
    // Types
    // ─────────────────────────────────────────────────────────────────────

    enum MarketStatus {
        Created,    // Market exists but not open
        Open,       // Accepting trades
        Closed,     // No more trades, awaiting resolution
        Resolved    // Outcome determined, payouts available
    }

    struct Trade {
        address forecaster;
        uint256 outcomeIndex;
        int256 sharesDelta;       // Can be negative (selling)
        uint256 creditCost;       // Employee credits spent
        uint256 timestamp;
    }

    // ─────────────────────────────────────────────────────────────────────
    // State
    // ─────────────────────────────────────────────────────────────────────

    /// @notice Market ID (matches the Admin NFT token ID)
    uint256 public immutable marketId;

    /// @notice The market question
    string public question;

    /// @notice Labels for each outcome (e.g., ["Yes", "No"])
    string[] public outcomeLabels;

    /// @notice Number of outcomes
    uint256 public immutable numOutcomes;

    /// @notice Liquidity parameter b (18 decimals)
    uint256 public liquidityParameter;

    /// @notice Initial liquidity parameter (immutable, for audit)
    uint256 public immutable initialLiquidityParameter;

    /// @notice Current shares for each outcome (18 decimals, can be negative in int256)
    int256[] public shares;

    /// @notice Current market status
    MarketStatus public status;

    /// @notice Market end time (trading closes automatically)
    uint256 public immutable endTime;

    /// @notice Winning outcome index (only valid after resolution)
    uint256 public winningOutcome;

    /// @notice Market admin NFT contract
    address public immutable adminNFT;

    /// @notice Employee credit token contract (ERC1155)
    address public creditToken;

    /// @notice All trades in this market
    Trade[] public trades;

    /// @notice Forecaster address => total credits spent
    mapping(address => uint256) public creditsSpent;

    // ─────────────────────────────────────────────────────────────────────
    // Constants
    // ─────────────────────────────────────────────────────────────────────

    uint256 internal constant WAD = 1e18;
    int256 internal constant WAD_INT = 1e18;

    // ─────────────────────────────────────────────────────────────────────
    // Events
    // ─────────────────────────────────────────────────────────────────────

    event MarketOpened(uint256 indexed marketId);
    event MarketClosed(uint256 indexed marketId);
    event MarketExpired(uint256 indexed marketId, uint256 endTime);
    event MarketResolved(uint256 indexed marketId, uint256 winningOutcome);
    event LiquidityIncreased(uint256 indexed marketId, uint256 oldB, uint256 newB);
    event TradeSubmitted(
        uint256 indexed marketId,
        address indexed forecaster,
        uint256 outcomeIndex,
        int256 sharesDelta,
        uint256 creditCost,
        uint256[] newPrices
    );

    // ─────────────────────────────────────────────────────────────────────
    // Errors
    // ─────────────────────────────────────────────────────────────────────

    error NotMarketAdmin();
    error MarketNotOpen();
    error MarketNotClosed();
    error MarketAlreadyResolved();
    error MarketExpiredError();
    error InvalidOutcome(uint256 outcome);
    error InvalidLiquidity();
    error InvalidEndTime();
    error LiquidityCannotDecrease(uint256 current, uint256 requested);
    error InsufficientCredits(uint256 required, uint256 available);
    error ZeroTrade();

    // ─────────────────────────────────────────────────────────────────────
    // Modifiers
    // ─────────────────────────────────────────────────────────────────────

    modifier onlyMarketAdmin() {
        if (!_isMarketAdmin(msg.sender)) revert NotMarketAdmin();
        _;
    }

    modifier whenOpen() {
        if (status != MarketStatus.Open) revert MarketNotOpen();
        if (block.timestamp >= endTime) revert MarketExpiredError();
        _;
    }

    // ─────────────────────────────────────────────────────────────────────
    // Constructor
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @param _marketId Market ID (matches Admin NFT token ID)
     * @param _question The market question
     * @param _outcomeLabels Labels for each outcome
     * @param _liquidityParameter Initial liquidity parameter b (18 decimals)
     * @param _endTime Unix timestamp when trading closes
     * @param _adminNFT Address of the MarketAdminNFT contract
     * @param _creditToken Address of the EmployeeCreditToken contract (ERC1155)
     * @param _admin Initial owner (market admin)
     */
    constructor(
        uint256 _marketId,
        string memory _question,
        string[] memory _outcomeLabels,
        uint256 _liquidityParameter,
        uint256 _endTime,
        address _adminNFT,
        address _creditToken,
        address _admin
    ) Ownable(_admin) {
        require(_outcomeLabels.length >= 2, "Min 2 outcomes");
        require(_liquidityParameter > 0, "b must be positive");
        if (_endTime <= block.timestamp) revert InvalidEndTime();

        marketId = _marketId;
        question = _question;
        numOutcomes = _outcomeLabels.length;
        liquidityParameter = _liquidityParameter;
        initialLiquidityParameter = _liquidityParameter;
        endTime = _endTime;
        adminNFT = _adminNFT;
        creditToken = _creditToken;

        // Initialize outcome labels and shares
        for (uint256 i = 0; i < _outcomeLabels.length; i++) {
            outcomeLabels.push(_outcomeLabels[i]);
            shares.push(0); // Start with q = 0 for all outcomes
        }

        status = MarketStatus.Created;
    }

    // ─────────────────────────────────────────────────────────────────────
    // Admin Functions
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @notice Open the market for trading
     */
    function openMarket() external onlyMarketAdmin {
        require(status == MarketStatus.Created, "Already opened");
        status = MarketStatus.Open;
        emit MarketOpened(marketId);
    }

    /**
     * @notice Close the market (no more trades)
     */
    function closeMarket() external onlyMarketAdmin {
        require(status == MarketStatus.Open, "Not open");
        status = MarketStatus.Closed;
        emit MarketClosed(marketId);
    }

    /**
     * @notice Resolve the market with a winning outcome
     * @param _winningOutcome Index of the winning outcome
     */
    function resolveMarket(uint256 _winningOutcome) external onlyMarketAdmin {
        if (status == MarketStatus.Resolved) revert MarketAlreadyResolved();
        if (_winningOutcome >= numOutcomes) revert InvalidOutcome(_winningOutcome);

        // Can resolve from Open or Closed state
        status = MarketStatus.Resolved;
        winningOutcome = _winningOutcome;

        emit MarketResolved(marketId, _winningOutcome);
    }

    /**
     * @notice Increase the liquidity parameter (can only go up, never down)
     * @param _newB New liquidity parameter (18 decimals)
     * @dev Enforces immutability policy: b can only increase
     */
    function increaseLiquidity(uint256 _newB) external onlyMarketAdmin {
        if (_newB == 0) revert InvalidLiquidity();
        if (_newB < liquidityParameter) {
            revert LiquidityCannotDecrease(liquidityParameter, _newB);
        }

        uint256 oldB = liquidityParameter;
        liquidityParameter = _newB;

        emit LiquidityIncreased(marketId, oldB, _newB);
    }

    /**
     * @notice Update the credit token contract (admin only)
     */
    function setCreditToken(address _token) external onlyMarketAdmin {
        require(_token != address(0), "Zero address");
        creditToken = _token;
    }

    /**
     * @notice Auto-scale liquidity based on total credits minted
     * @param totalCredits Total credits minted for this market
     * @dev Called by EmployeeCreditToken when minting credits
     *      Formula: b = max(currentB, totalCredits / 10)
     *      This means spending ALL credits moves price from 50% to ~100%
     */
    function autoScaleLiquidity(uint256 totalCredits) external {
        // Only the credit token can call this
        require(msg.sender == creditToken, "Only credit token");
        
        // Calculate recommended b: totalCredits / 10
        // This ensures spending ALL credits can move price from 50% to ~100%
        uint256 recommendedB = totalCredits / 10;
        
        // Only increase, never decrease
        if (recommendedB > liquidityParameter) {
            uint256 oldB = liquidityParameter;
            liquidityParameter = recommendedB;
            emit LiquidityIncreased(marketId, oldB, recommendedB);
        }
    }

    // ─────────────────────────────────────────────────────────────────────
    // Trading
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @notice Submit a trade (buy shares in an outcome)
     * @param outcomeIndex Which outcome to buy shares in
     * @param sharesDelta Number of shares to buy (18 decimals)
     * @dev Caller must have sufficient EmployeeCreditTokens for this market
     */
    function submitTrade(
        uint256 outcomeIndex,
        int256 sharesDelta
    ) external nonReentrant whenOpen {
        if (outcomeIndex >= numOutcomes) revert InvalidOutcome(outcomeIndex);
        if (sharesDelta == 0) revert ZeroTrade();

        // Calculate the cost in credits
        uint256 creditCost = _calculateCreditCost(outcomeIndex, sharesDelta);

        // Burn employee credits from the caller (ERC1155: tokenId = marketId)
        IEmployeeCreditToken(creditToken).burn(
            marketId,
            msg.sender,
            creditCost,
            "trade_submission"
        );

        // Update shares
        shares[outcomeIndex] += sharesDelta;

        // Record the trade
        trades.push(Trade({
            forecaster: msg.sender,
            outcomeIndex: outcomeIndex,
            sharesDelta: sharesDelta,
            creditCost: creditCost,
            timestamp: block.timestamp
        }));

        creditsSpent[msg.sender] += creditCost;

        // Get new prices for the event
        uint256[] memory newPrices = getPrices();

        emit TradeSubmitted(
            marketId,
            msg.sender,
            outcomeIndex,
            sharesDelta,
            creditCost,
            newPrices
        );
    }

    // ─────────────────────────────────────────────────────────────────────
    // LMSR Calculations
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @notice Calculate current prices (probabilities) for all outcomes
     * @return prices Array of prices in 18-decimal format (sum to 1e18)
     */
    function getPrices() public view returns (uint256[] memory prices) {
        prices = new uint256[](numOutcomes);

        int256 b = int256(liquidityParameter);

        // Calculate scaled q values: q_i / b
        int256[] memory scaledQ = new int256[](numOutcomes);
        for (uint256 i = 0; i < numOutcomes; i++) {
            scaledQ[i] = (shares[i] * WAD_INT) / b;
        }

        // Find max for numerical stability (log-sum-exp trick)
        int256 maxScaledQ = FixedPointMath.max(scaledQ);

        // Calculate sum of exp(q_i / b - max)
        int256 sumExp = 0;
        int256[] memory expValues = new int256[](numOutcomes);

        for (uint256 i = 0; i < numOutcomes; i++) {
            expValues[i] = FixedPointMath.expWad(scaledQ[i] - maxScaledQ);
            sumExp += expValues[i];
        }

        // Price = exp(q_i / b - max) / sum
        for (uint256 i = 0; i < numOutcomes; i++) {
            prices[i] = uint256((expValues[i] * WAD_INT) / sumExp);
        }

        return prices;
    }

    /**
     * @notice Calculate the cost function C(q)
     * @return cost The cost value (18 decimals)
     */
    function getCost() public view returns (int256 cost) {
        int256 b = int256(liquidityParameter);

        // Calculate scaled q values
        int256[] memory scaledQ = new int256[](numOutcomes);
        for (uint256 i = 0; i < numOutcomes; i++) {
            scaledQ[i] = (shares[i] * WAD_INT) / b;
        }

        // Find max for numerical stability
        int256 maxScaledQ = FixedPointMath.max(scaledQ);

        // Sum of exp(q_i / b - max)
        int256 sumExp = 0;
        for (uint256 i = 0; i < numOutcomes; i++) {
            sumExp += FixedPointMath.expWad(scaledQ[i] - maxScaledQ);
        }

        // C(q) = b * (max + ln(sumExp))
        int256 lnSumExp = FixedPointMath.lnWad(sumExp);
        cost = (b * (maxScaledQ + lnSumExp)) / WAD_INT;

        return cost;
    }

    /**
     * @notice Calculate the credit cost for a trade
     * @param outcomeIndex The outcome to trade
     * @param sharesDelta The shares to buy (can be negative for sell)
     * @return creditCost The cost in employee credits (always positive)
     */
    function _calculateCreditCost(
        uint256 outcomeIndex,
        int256 sharesDelta
    ) internal view returns (uint256 creditCost) {
        // Calculate cost before
        int256 costBefore = getCost();

        // Calculate cost after (temporarily update shares)
        int256 b = int256(liquidityParameter);

        int256[] memory scaledQAfter = new int256[](numOutcomes);
        for (uint256 i = 0; i < numOutcomes; i++) {
            int256 newShares = shares[i];
            if (i == outcomeIndex) {
                newShares += sharesDelta;
            }
            scaledQAfter[i] = (newShares * WAD_INT) / b;
        }

        int256 maxScaledQ = FixedPointMath.max(scaledQAfter);
        int256 sumExp = 0;
        for (uint256 i = 0; i < numOutcomes; i++) {
            sumExp += FixedPointMath.expWad(scaledQAfter[i] - maxScaledQ);
        }

        int256 lnSumExp = FixedPointMath.lnWad(sumExp);
        int256 costAfter = (b * (maxScaledQ + lnSumExp)) / WAD_INT;

        // Trade cost = |costAfter - costBefore|
        int256 tradeCost = costAfter - costBefore;

        // For buying (positive delta), cost is positive
        // For selling (negative delta), cost can be negative (you get credits back)
        // For simplicity, we always charge the absolute value
        if (tradeCost < 0) {
            tradeCost = -tradeCost;
        }

        // Scale to credit cost (1:1 for now, can add multiplier)
        creditCost = uint256(tradeCost);

        // Minimum cost to prevent spam
        if (creditCost == 0) {
            creditCost = 1;
        }

        return creditCost;
    }

    /**
     * @notice Preview the credit cost for a trade (view function)
     */
    function previewTradeCost(
        uint256 outcomeIndex,
        int256 sharesDelta
    ) external view returns (uint256) {
        return _calculateCreditCost(outcomeIndex, sharesDelta);
    }

    // ─────────────────────────────────────────────────────────────────────
    // View Functions
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @notice Get all current shares
     */
    function getShares() external view returns (int256[] memory) {
        return shares;
    }

    /**
     * @notice Get all outcome labels
     */
    function getOutcomeLabels() external view returns (string[] memory) {
        return outcomeLabels;
    }

    /**
     * @notice Get total number of trades
     */
    function totalTrades() external view returns (uint256) {
        return trades.length;
    }

    /**
     * @notice Get trade by index
     */
    function getTrade(uint256 index) external view returns (Trade memory) {
        return trades[index];
    }

    /**
     * @notice Get employee's credit balance for this market
     */
    function getEmployeeCredits(address employee) external view returns (uint256) {
        return IEmployeeCreditToken(creditToken).balanceOf(employee, marketId);
    }

    /**
     * @notice Check if address is the market admin
     */
    function _isMarketAdmin(address account) internal view returns (bool) {
        // Check if they own the specific Admin NFT for this market
        IMarketAdminNFT nft = IMarketAdminNFT(adminNFT);
        return nft.isMarketAdmin(marketId, account) || account == owner();
    }

    /**
     * @notice Public check for market admin
     */
    function isMarketAdmin(address account) external view returns (bool) {
        return _isMarketAdmin(account);
    }

    /**
     * @notice Check if market has expired (end time passed)
     */
    function isExpired() external view returns (bool) {
        return block.timestamp >= endTime;
    }

    /**
     * @notice Get time remaining until market closes (0 if expired)
     */
    function timeRemaining() external view returns (uint256) {
        if (block.timestamp >= endTime) return 0;
        return endTime - block.timestamp;
    }

    /**
     * @notice Check if trading is currently possible
     */
    function canTrade() external view returns (bool) {
        return status == MarketStatus.Open && block.timestamp < endTime;
    }
}

// ─────────────────────────────────────────────────────────────────────────
// Interfaces
// ─────────────────────────────────────────────────────────────────────────

interface IEmployeeCreditToken {
    function burn(uint256 marketId, address employee, uint256 amount, string calldata reason) external;
    function balanceOf(address account, uint256 id) external view returns (uint256);
    function mint(uint256 marketId, address employee, uint256 amount) external;
}

interface IMarketAdminNFT {
    function isMarketAdmin(uint256 tokenId, address account) external view returns (bool);
    function ownerOf(uint256 tokenId) external view returns (address);
}
