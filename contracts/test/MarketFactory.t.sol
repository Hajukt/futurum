// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test, console} from "forge-std/Test.sol";
import {FUTToken} from "../src/FUTToken.sol";
import {MarketCredit} from "../src/MarketCredit.sol";
import {MarketAdminNFT} from "../src/MarketAdminNFT.sol";
import {EmployeeCreditToken} from "../src/EmployeeCreditToken.sol";
import {MarketFactory} from "../src/MarketFactory.sol";
import {LMSRMarket} from "../src/LMSRMarket.sol";

contract MarketFactoryTest is Test {
    FUTToken public futToken;
    MarketCredit public marketCredit;
    MarketAdminNFT public adminNFT;
    EmployeeCreditToken public employeeCredit;
    MarketFactory public factory;

    address public owner;
    address public treasury;
    address public user1;
    address public user2;

    uint256 constant INITIAL_FUT_SUPPLY = 10_000_000 * 1e18;
    uint256 constant CREDIT_PRICE = 1000 * 1e18;
    uint256 constant WAD = 1e18;

    function setUp() public {
        owner = address(this);
        treasury = makeAddr("treasury");
        user1 = makeAddr("user1");
        user2 = makeAddr("user2");

        // Deploy all contracts
        futToken = new FUTToken(INITIAL_FUT_SUPPLY, owner);
        marketCredit = new MarketCredit();
        adminNFT = new MarketAdminNFT();
        employeeCredit = new EmployeeCreditToken(address(adminNFT));
        factory = new MarketFactory(address(futToken), treasury, CREDIT_PRICE);

        // Configure
        marketCredit.setFactory(address(factory));
        adminNFT.setFactory(address(factory));
        employeeCredit.setFactory(address(factory));
        factory.setContracts(address(marketCredit), address(adminNFT), address(employeeCredit));

        // Give users some FUT
        futToken.transfer(user1, 10000 * WAD);
        futToken.transfer(user2, 10000 * WAD);
    }

    // ─────────────────────────────────────────────────────────────────────
    // Step A: Buy Credits
    // ─────────────────────────────────────────────────────────────────────

    function test_BuyCredits() public {
        vm.startPrank(user1);
        futToken.approve(address(factory), CREDIT_PRICE * 3);
        factory.buyCredits(3);
        vm.stopPrank();

        // Check credits
        assertEq(factory.creditsOf(user1), 3);
        assertEq(marketCredit.balanceOf(user1, 1), 3);

        // Check FUT transferred to treasury
        assertEq(futToken.balanceOf(treasury), CREDIT_PRICE * 3);
        assertEq(factory.totalFutCollected(), CREDIT_PRICE * 3);
        assertEq(factory.totalCreditsSold(), 3);
    }

    function test_BuyCredits_Quote() public view {
        uint256 quote = factory.quoteBuyCredits(5);
        assertEq(quote, CREDIT_PRICE * 5);
    }

    function test_BuyCredits_ZeroAmount_Reverts() public {
        vm.prank(user1);
        vm.expectRevert(MarketFactory.ZeroAmount.selector);
        factory.buyCredits(0);
    }

    // ─────────────────────────────────────────────────────────────────────
    // Step B: Redeem Credit
    // ─────────────────────────────────────────────────────────────────────

    function test_RedeemCredit() public {
        // Step A: Buy credit
        vm.startPrank(user1);
        futToken.approve(address(factory), CREDIT_PRICE);
        factory.buyCredits(1);

        // Step B: Redeem
        string[] memory outcomes = new string[](2);
        outcomes[0] = "Yes";
        outcomes[1] = "No";

        (uint256 marketId, address marketAddr) = factory.redeemCredit(
            "Will it rain tomorrow?",
            outcomes,
            100 * WAD,
            block.timestamp + 30 days,
            user1
        );
        vm.stopPrank();

        // Check market created
        assertEq(factory.totalMarketsCreated(), 1);
        assertEq(factory.marketById(marketId), marketAddr);

        // Check credit burned
        assertEq(factory.creditsOf(user1), 0);

        // Check admin NFT minted
        assertEq(adminNFT.ownerOf(marketId), user1);

        // Check market is functional
        LMSRMarket market = LMSRMarket(marketAddr);
        assertEq(market.question(), "Will it rain tomorrow?");
        assertEq(market.numOutcomes(), 2);
        assertEq(market.liquidityParameter(), 100 * WAD);
    }

    function test_RedeemCredit_InsufficientCredits_Reverts() public {
        // No credits purchased
        string[] memory outcomes = new string[](2);
        outcomes[0] = "Yes";
        outcomes[1] = "No";

        vm.prank(user1);
        vm.expectRevert(MarketFactory.InsufficientCredits.selector);
        factory.redeemCredit("Question?", outcomes, 100 * WAD, block.timestamp + 30 days, user1);
    }

    function test_RedeemCredit_MinTwoOutcomes_Reverts() public {
        vm.startPrank(user1);
        futToken.approve(address(factory), CREDIT_PRICE);
        factory.buyCredits(1);

        string[] memory outcomes = new string[](1);
        outcomes[0] = "Only one";

        vm.expectRevert(MarketFactory.MinTwoOutcomes.selector);
        factory.redeemCredit("Question?", outcomes, 100 * WAD, block.timestamp + 30 days, user1);
        vm.stopPrank();
    }

    // ─────────────────────────────────────────────────────────────────────
    // Full Flow: Buy → Configure → Redeem → Trade
    // ─────────────────────────────────────────────────────────────────────

    function test_FullFlow() public {
        // User1 buys credits
        vm.startPrank(user1);
        futToken.approve(address(factory), CREDIT_PRICE * 2);
        factory.buyCredits(2);
        assertEq(factory.creditsOf(user1), 2);

        // User1 creates first market
        string[] memory outcomes = new string[](2);
        outcomes[0] = "Yes";
        outcomes[1] = "No";

        (uint256 marketId1, address marketAddr1) = factory.redeemCredit(
            "Market 1?",
            outcomes,
            100 * WAD,
            block.timestamp + 30 days,
            user1
        );
        assertEq(factory.creditsOf(user1), 1);
        vm.stopPrank();

        // Admin (user1) mints employee credits
        vm.prank(user1);
        employeeCredit.mint(marketId1, user2, 500 * WAD);

        // Open market
        LMSRMarket market = LMSRMarket(marketAddr1);
        vm.prank(user1);
        market.openMarket();

        // Employee (user2) trades
        uint256 creditsBefore = employeeCredit.balanceOf(user2, marketId1);
        vm.prank(user2);
        market.submitTrade(0, int256(10 * WAD));
        uint256 creditsAfter = employeeCredit.balanceOf(user2, marketId1);

        // Verify trade happened
        assertLt(creditsAfter, creditsBefore);
        assertEq(market.totalTrades(), 1);

        // User1 still has 1 credit for another market
        assertEq(factory.creditsOf(user1), 1);
    }

    // ─────────────────────────────────────────────────────────────────────
    // Admin Functions
    // ─────────────────────────────────────────────────────────────────────

    function test_GrantCredits() public {
        factory.grantCredits(user1, 5);
        assertEq(factory.creditsOf(user1), 5);
    }

    function test_SetCreditPrice() public {
        uint256 newPrice = 500 * WAD;
        factory.setCreditPrice(newPrice);
        assertEq(factory.creditPriceFut(), newPrice);

        // User buys at new price
        vm.startPrank(user1);
        futToken.approve(address(factory), newPrice);
        factory.buyCredits(1);
        vm.stopPrank();

        assertEq(futToken.balanceOf(treasury), newPrice);
    }

    function test_Pause() public {
        factory.setPaused(true);

        vm.startPrank(user1);
        futToken.approve(address(factory), CREDIT_PRICE);
        vm.expectRevert(MarketFactory.FactoryPaused.selector);
        factory.buyCredits(1);
        vm.stopPrank();
    }

    // ─────────────────────────────────────────────────────────────────────
    // View Functions
    // ─────────────────────────────────────────────────────────────────────

    function test_CanCreateMarkets() public {
        assertFalse(factory.canCreateMarkets(user1, 1));

        vm.startPrank(user1);
        futToken.approve(address(factory), CREDIT_PRICE * 3);
        factory.buyCredits(3);
        vm.stopPrank();

        assertTrue(factory.canCreateMarkets(user1, 1));
        assertTrue(factory.canCreateMarkets(user1, 3));
        assertFalse(factory.canCreateMarkets(user1, 4));
    }
}
