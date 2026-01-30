// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test, console} from "forge-std/Test.sol";
import {FUTToken} from "../src/FUTToken.sol";

contract FUTTokenTest is Test {
    FUTToken public token;
    address public owner;
    address public treasury;
    address public user1;
    address public user2;

    uint256 constant INITIAL_SUPPLY = 1_000_000 * 1e18; // 1M tokens

    function setUp() public {
        owner = address(this);
        treasury = makeAddr("treasury");
        user1 = makeAddr("user1");
        user2 = makeAddr("user2");

        token = new FUTToken(INITIAL_SUPPLY, treasury);
    }

    // ─────────────────────────────────────────────────────────────────────
    // Initial State
    // ─────────────────────────────────────────────────────────────────────

    function test_InitialSupply() public view {
        assertEq(token.totalSupply(), INITIAL_SUPPLY);
        assertEq(token.balanceOf(treasury), INITIAL_SUPPLY);
    }

    function test_TokenMetadata() public view {
        assertEq(token.name(), "Futurum");
        assertEq(token.symbol(), "FUT");
        assertEq(token.decimals(), 18);
    }

    function test_OwnerIsMinter() public view {
        assertTrue(token.isMinter(owner));
    }

    // ─────────────────────────────────────────────────────────────────────
    // Minting
    // ─────────────────────────────────────────────────────────────────────

    function test_MintByMinter() public {
        uint256 amount = 100 * 1e18;
        token.mint(user1, amount);

        assertEq(token.balanceOf(user1), amount);
        assertEq(token.totalSupply(), INITIAL_SUPPLY + amount);
    }

    function test_MintByNonMinter_Reverts() public {
        vm.prank(user1);
        vm.expectRevert(abi.encodeWithSelector(FUTToken.NotMinter.selector, user1));
        token.mint(user2, 100 * 1e18);
    }

    function test_AddMinter() public {
        token.addMinter(user1);
        assertTrue(token.isMinter(user1));

        vm.prank(user1);
        token.mint(user2, 50 * 1e18);
        assertEq(token.balanceOf(user2), 50 * 1e18);
    }

    function test_RemoveMinter() public {
        token.addMinter(user1);
        token.removeMinter(user1);
        assertFalse(token.isMinter(user1));
    }

    // ─────────────────────────────────────────────────────────────────────
    // Burning
    // ─────────────────────────────────────────────────────────────────────

    function test_Burn() public {
        uint256 amount = 100 * 1e18;

        vm.prank(treasury);
        token.burn(amount);

        assertEq(token.balanceOf(treasury), INITIAL_SUPPLY - amount);
        assertEq(token.totalSupply(), INITIAL_SUPPLY - amount);
    }

    function test_ProtocolBurn() public {
        uint256 amount = 100 * 1e18;

        vm.prank(treasury);
        token.protocolBurn(amount, "market_creation");

        assertEq(token.balanceOf(treasury), INITIAL_SUPPLY - amount);
        assertEq(token.totalBurned(), amount);
    }

    function test_ProtocolBurnFrom() public {
        uint256 amount = 100 * 1e18;

        // Treasury approves user1 to burn
        vm.prank(treasury);
        token.approve(user1, amount);

        // User1 burns from treasury
        vm.prank(user1);
        token.protocolBurnFrom(treasury, amount, "fee_payment");

        assertEq(token.balanceOf(treasury), INITIAL_SUPPLY - amount);
        assertEq(token.totalBurned(), amount);
    }

    // ─────────────────────────────────────────────────────────────────────
    // Transfers
    // ─────────────────────────────────────────────────────────────────────

    function test_Transfer() public {
        uint256 amount = 100 * 1e18;

        vm.prank(treasury);
        token.transfer(user1, amount);

        assertEq(token.balanceOf(user1), amount);
        assertEq(token.balanceOf(treasury), INITIAL_SUPPLY - amount);
    }

    function test_TransferFrom() public {
        uint256 amount = 100 * 1e18;

        vm.prank(treasury);
        token.approve(user1, amount);

        vm.prank(user1);
        token.transferFrom(treasury, user2, amount);

        assertEq(token.balanceOf(user2), amount);
    }

    // ─────────────────────────────────────────────────────────────────────
    // Edge Cases
    // ─────────────────────────────────────────────────────────────────────

    function test_MintZeroAmount_Reverts() public {
        vm.expectRevert(FUTToken.ZeroAmount.selector);
        token.mint(user1, 0);
    }

    function test_MintToZeroAddress_Reverts() public {
        vm.expectRevert(FUTToken.ZeroAddress.selector);
        token.mint(address(0), 100 * 1e18);
    }

    function test_ProtocolBurnZero_Reverts() public {
        vm.prank(treasury);
        vm.expectRevert(FUTToken.ZeroAmount.selector);
        token.protocolBurn(0, "test");
    }

    // ─────────────────────────────────────────────────────────────────────
    // Fuzz Tests
    // ─────────────────────────────────────────────────────────────────────

    function testFuzz_MintAndBurn(uint256 mintAmount, uint256 burnAmount) public {
        mintAmount = bound(mintAmount, 1, type(uint128).max);
        burnAmount = bound(burnAmount, 1, mintAmount);

        token.mint(user1, mintAmount);
        assertEq(token.balanceOf(user1), mintAmount);

        vm.prank(user1);
        token.burn(burnAmount);
        assertEq(token.balanceOf(user1), mintAmount - burnAmount);
    }
}
