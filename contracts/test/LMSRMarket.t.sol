// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test, console} from "forge-std/Test.sol";
import {LMSRMarket} from "../src/LMSRMarket.sol";
import {MarketAdminNFT} from "../src/MarketAdminNFT.sol";
import {EmployeeCreditToken} from "../src/EmployeeCreditToken.sol";
import {FixedPointMath} from "../src/libraries/FixedPointMath.sol";

contract LMSRMarketTest is Test {
    LMSRMarket public market;
    MarketAdminNFT public adminNFT;
    EmployeeCreditToken public creditToken;

    address public owner;
    address public admin;
    address public forecaster1;
    address public forecaster2;

    uint256 constant WAD = 1e18;
    uint256 constant LIQUIDITY_B = 100 * WAD; // b = 100
    uint256 public marketId;

    function setUp() public {
        owner = address(this);
        admin = makeAddr("admin");
        forecaster1 = makeAddr("forecaster1");
        forecaster2 = makeAddr("forecaster2");

        // Deploy Admin NFT
        adminNFT = new MarketAdminNFT();

        // Deploy Credit Token (ERC1155)
        creditToken = new EmployeeCreditToken(address(adminNFT));

        // Set up the admin NFT factory (so we can mint)
        adminNFT.setFactory(address(this));

        // Mint admin NFT to the market admin
        marketId = adminNFT.mint(admin, "Will BTC reach $100k?");

        // Create outcome labels
        string[] memory outcomes = new string[](2);
        outcomes[0] = "Yes";
        outcomes[1] = "No";

        // Deploy the market (end time: 30 days from now)
        market = new LMSRMarket(
            marketId,
            "Will BTC reach $100k?",
            outcomes,
            LIQUIDITY_B,
            block.timestamp + 30 days,
            address(adminNFT),
            address(creditToken),
            admin
        );

        // Add market as authorized burner
        creditToken.addBurner(address(market));

        // Mint credits to forecasters for this market
        creditToken.ownerMint(marketId, forecaster1, 1000 * WAD);
        creditToken.ownerMint(marketId, forecaster2, 1000 * WAD);
    }

    // ─────────────────────────────────────────────────────────────────────
    // Initial State
    // ─────────────────────────────────────────────────────────────────────

    function test_InitialState() public view {
        assertEq(market.question(), "Will BTC reach $100k?");
        assertEq(market.numOutcomes(), 2);
        assertEq(market.liquidityParameter(), LIQUIDITY_B);
        assertEq(market.initialLiquidityParameter(), LIQUIDITY_B);
        assertEq(uint256(market.status()), uint256(LMSRMarket.MarketStatus.Created));
    }

    function test_InitialPrices() public view {
        // With q = [0, 0], prices should be [0.5, 0.5]
        uint256[] memory prices = market.getPrices();

        assertEq(prices.length, 2);
        // Allow some tolerance for fixed-point math
        assertApproxEqRel(prices[0], WAD / 2, 0.01e18); // 0.5 ± 1%
        assertApproxEqRel(prices[1], WAD / 2, 0.01e18);
    }

    function test_InitialShares() public view {
        int256[] memory shares = market.getShares();
        assertEq(shares.length, 2);
        assertEq(shares[0], 0);
        assertEq(shares[1], 0);
    }

    function test_EmployeeCredits() public view {
        assertEq(market.getEmployeeCredits(forecaster1), 1000 * WAD);
        assertEq(market.getEmployeeCredits(forecaster2), 1000 * WAD);
    }

    // ─────────────────────────────────────────────────────────────────────
    // Market Admin Functions
    // ─────────────────────────────────────────────────────────────────────

    function test_OpenMarket() public {
        vm.prank(admin);
        market.openMarket();

        assertEq(uint256(market.status()), uint256(LMSRMarket.MarketStatus.Open));
    }

    function test_OpenMarket_NotAdmin_Reverts() public {
        vm.prank(forecaster1);
        vm.expectRevert(LMSRMarket.NotMarketAdmin.selector);
        market.openMarket();
    }

    function test_CloseMarket() public {
        vm.startPrank(admin);
        market.openMarket();
        market.closeMarket();
        vm.stopPrank();

        assertEq(uint256(market.status()), uint256(LMSRMarket.MarketStatus.Closed));
    }

    function test_ResolveMarket() public {
        vm.startPrank(admin);
        market.openMarket();
        market.resolveMarket(0); // Yes wins
        vm.stopPrank();

        assertEq(uint256(market.status()), uint256(LMSRMarket.MarketStatus.Resolved));
        assertEq(market.winningOutcome(), 0);
    }

    function test_IncreaseLiquidity() public {
        uint256 newB = 200 * WAD;

        vm.prank(admin);
        market.increaseLiquidity(newB);

        assertEq(market.liquidityParameter(), newB);
        assertEq(market.initialLiquidityParameter(), LIQUIDITY_B); // Initial unchanged
    }

    function test_DecreaseLiquidity_Reverts() public {
        uint256 newB = 50 * WAD; // Less than current

        vm.prank(admin);
        vm.expectRevert(
            abi.encodeWithSelector(
                LMSRMarket.LiquidityCannotDecrease.selector,
                LIQUIDITY_B,
                newB
            )
        );
        market.increaseLiquidity(newB);
    }

    // ─────────────────────────────────────────────────────────────────────
    // Trading
    // ─────────────────────────────────────────────────────────────────────

    function test_SubmitTrade() public {
        vm.prank(admin);
        market.openMarket();

        uint256 creditsBefore = creditToken.balanceOf(forecaster1, marketId);

        // Preview trade cost
        uint256 creditCost = market.previewTradeCost(0, int256(10 * WAD));
        console.log("Trade cost for 10 shares:", creditCost);

        // Submit trade
        vm.prank(forecaster1);
        market.submitTrade(0, int256(10 * WAD)); // Buy 10 shares of Yes

        // Check shares updated
        int256[] memory shares = market.getShares();
        assertEq(shares[0], int256(10 * WAD));
        assertEq(shares[1], 0);

        // Check credits consumed
        uint256 creditsAfter = creditToken.balanceOf(forecaster1, marketId);
        assertEq(creditsBefore - creditsAfter, creditCost);

        // Check trade recorded
        assertEq(market.totalTrades(), 1);
    }

    function test_TradingMovesPrice() public {
        vm.prank(admin);
        market.openMarket();

        uint256[] memory pricesBefore = market.getPrices();
        console.log("Price Yes before:", pricesBefore[0]);

        // Buy Yes shares
        vm.prank(forecaster1);
        market.submitTrade(0, int256(50 * WAD));

        uint256[] memory pricesAfter = market.getPrices();
        console.log("Price Yes after:", pricesAfter[0]);

        // Yes price should increase
        assertGt(pricesAfter[0], pricesBefore[0]);
        // No price should decrease
        assertLt(pricesAfter[1], pricesBefore[1]);
    }

    function test_TradeNotOpen_Reverts() public {
        // Market not open yet
        vm.prank(forecaster1);
        vm.expectRevert(LMSRMarket.MarketNotOpen.selector);
        market.submitTrade(0, int256(10 * WAD));
    }

    function test_TradeInvalidOutcome_Reverts() public {
        vm.prank(admin);
        market.openMarket();

        vm.prank(forecaster1);
        vm.expectRevert(abi.encodeWithSelector(LMSRMarket.InvalidOutcome.selector, 5));
        market.submitTrade(5, int256(10 * WAD)); // Invalid outcome index
    }

    function test_TradeInsufficientCredits_Reverts() public {
        vm.prank(admin);
        market.openMarket();

        // Try to trade more than forecaster has credits for
        // A large trade will cost more than their 1000 credits
        vm.prank(forecaster1);
        vm.expectRevert(); // Will revert with InsufficientCredits from credit token
        market.submitTrade(0, int256(10000 * WAD));
    }

    // ─────────────────────────────────────────────────────────────────────
    // LMSR Math Verification
    // ─────────────────────────────────────────────────────────────────────

    function test_PricesSumToOne() public view {
        uint256[] memory prices = market.getPrices();
        uint256 sum = prices[0] + prices[1];

        // Should sum to approximately 1e18
        assertApproxEqRel(sum, WAD, 0.01e18); // Within 1%
    }

    function test_MultipleTradesConsistency() public {
        vm.prank(admin);
        market.openMarket();

        // Multiple trades
        vm.prank(forecaster1);
        market.submitTrade(0, int256(20 * WAD));

        vm.prank(forecaster2);
        market.submitTrade(1, int256(30 * WAD));

        vm.prank(forecaster1);
        market.submitTrade(0, int256(10 * WAD));

        // Verify state
        int256[] memory shares = market.getShares();
        assertEq(shares[0], int256(30 * WAD)); // 20 + 10
        assertEq(shares[1], int256(30 * WAD)); // 30

        // Prices should still sum to 1
        uint256[] memory prices = market.getPrices();
        assertApproxEqRel(prices[0] + prices[1], WAD, 0.01e18);

        // With equal shares, prices should be equal
        assertApproxEqRel(prices[0], prices[1], 0.01e18);
    }

    // ─────────────────────────────────────────────────────────────────────
    // Fixed Point Math Tests
    // ─────────────────────────────────────────────────────────────────────

    function test_ExpWad_Zero() public pure {
        int256 result = FixedPointMath.expWad(0);
        assertEq(result, int256(WAD)); // e^0 = 1
    }

    function test_ExpWad_One() public pure {
        int256 result = FixedPointMath.expWad(int256(WAD));
        // e^1 ≈ 2.718
        assertApproxEqRel(result, 2718281828459045235, 0.01e18);
    }

    function test_LnWad_One() public pure {
        int256 result = FixedPointMath.lnWad(int256(WAD));
        // ln(1) = 0
        assertApproxEqAbs(result, 0, 1e12); // Allow small error
    }

    function test_LnWad_E() public pure {
        // e ≈ 2.718281828
        int256 e = 2718281828459045235;
        int256 result = FixedPointMath.lnWad(e);
        // ln(e) = 1
        assertApproxEqRel(result, int256(WAD), 0.01e18);
    }
}
