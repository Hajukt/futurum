// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test, console} from "forge-std/Test.sol";
import {EmployeeCreditToken} from "../src/EmployeeCreditToken.sol";
import {MarketAdminNFT} from "../src/MarketAdminNFT.sol";

contract EmployeeCreditTokenTest is Test {
    EmployeeCreditToken public creditToken;
    MarketAdminNFT public adminNFT;

    address public owner;
    address public admin;
    address public employee1;
    address public employee2;
    address public mockMarket;

    uint256 public marketId;

    function setUp() public {
        owner = address(this);
        admin = makeAddr("admin");
        employee1 = makeAddr("employee1");
        employee2 = makeAddr("employee2");
        mockMarket = makeAddr("mockMarket");

        // Deploy Admin NFT
        adminNFT = new MarketAdminNFT();

        // Deploy Credit Token
        creditToken = new EmployeeCreditToken(address(adminNFT));

        // Set up admin NFT factory (so we can mint)
        adminNFT.setFactory(address(this));

        // Mint admin NFT to the market admin
        marketId = adminNFT.mint(admin, "Test Market");

        // Add mock market as burner
        creditToken.addBurner(mockMarket);
    }

    // ─────────────────────────────────────────────────────────────────────
    // Minting
    // ─────────────────────────────────────────────────────────────────────

    function test_MintByAdmin() public {
        uint256 amount = 100 * 1e18;

        vm.prank(admin);
        creditToken.mint(marketId, employee1, amount);

        assertEq(creditToken.balanceOf(employee1, marketId), amount);
        assertEq(creditToken.totalMinted(marketId), amount);
    }

    function test_MintByNonAdmin_Reverts() public {
        vm.prank(employee1);
        vm.expectRevert(
            abi.encodeWithSelector(
                EmployeeCreditToken.NotMarketAdmin.selector,
                employee1,
                marketId
            )
        );
        creditToken.mint(marketId, employee2, 100 * 1e18);
    }

    function test_OwnerMint() public {
        uint256 amount = 500 * 1e18;

        creditToken.ownerMint(marketId, employee1, amount);

        assertEq(creditToken.balanceOf(employee1, marketId), amount);
    }

    function test_MintBatch() public {
        address[] memory employees = new address[](2);
        employees[0] = employee1;
        employees[1] = employee2;

        uint256[] memory amounts = new uint256[](2);
        amounts[0] = 100 * 1e18;
        amounts[1] = 200 * 1e18;

        vm.prank(admin);
        creditToken.mintBatch(marketId, employees, amounts);

        assertEq(creditToken.balanceOf(employee1, marketId), 100 * 1e18);
        assertEq(creditToken.balanceOf(employee2, marketId), 200 * 1e18);
        assertEq(creditToken.totalMinted(marketId), 300 * 1e18);
    }

    // ─────────────────────────────────────────────────────────────────────
    // Burning
    // ─────────────────────────────────────────────────────────────────────

    function test_BurnByAuthorizedBurner() public {
        // Mint first
        vm.prank(admin);
        creditToken.mint(marketId, employee1, 100 * 1e18);

        // Burn via mock market
        vm.prank(mockMarket);
        creditToken.burn(marketId, employee1, 30 * 1e18, "trade");

        assertEq(creditToken.balanceOf(employee1, marketId), 70 * 1e18);
        assertEq(creditToken.totalBurned(marketId), 30 * 1e18);
    }

    function test_BurnByUnauthorized_Reverts() public {
        vm.prank(admin);
        creditToken.mint(marketId, employee1, 100 * 1e18);

        vm.prank(employee2);
        vm.expectRevert(
            abi.encodeWithSelector(EmployeeCreditToken.NotBurner.selector, employee2)
        );
        creditToken.burn(marketId, employee1, 10 * 1e18, "hack");
    }

    function test_BurnInsufficientCredits_Reverts() public {
        vm.prank(admin);
        creditToken.mint(marketId, employee1, 50 * 1e18);

        vm.prank(mockMarket);
        vm.expectRevert(
            abi.encodeWithSelector(
                EmployeeCreditToken.InsufficientCredits.selector,
                employee1,
                marketId,
                100 * 1e18,
                50 * 1e18
            )
        );
        creditToken.burn(marketId, employee1, 100 * 1e18, "trade");
    }

    // ─────────────────────────────────────────────────────────────────────
    // Soulbound (Non-Transferable)
    // ─────────────────────────────────────────────────────────────────────

    function test_TransferDisabled() public {
        vm.prank(admin);
        creditToken.mint(marketId, employee1, 100 * 1e18);

        vm.prank(employee1);
        vm.expectRevert(EmployeeCreditToken.TransfersDisabled.selector);
        creditToken.safeTransferFrom(employee1, employee2, marketId, 50 * 1e18, "");
    }

    function test_ApprovalDisabled() public {
        vm.prank(employee1);
        vm.expectRevert(EmployeeCreditToken.TransfersDisabled.selector);
        creditToken.setApprovalForAll(employee2, true);
    }

    // ─────────────────────────────────────────────────────────────────────
    // Factory Integration
    // ─────────────────────────────────────────────────────────────────────

    function test_AddBurnerFromFactory() public {
        address newMarket = makeAddr("newMarket");
        address mockFactory = makeAddr("mockFactory");

        creditToken.setFactory(mockFactory);

        vm.prank(mockFactory);
        creditToken.addBurnerFromFactory(newMarket);

        assertTrue(creditToken.isBurner(newMarket));
    }

    function test_AddBurnerFromNonFactory_Reverts() public {
        address newMarket = makeAddr("newMarket");
        address mockFactory = makeAddr("mockFactory");

        creditToken.setFactory(mockFactory);

        vm.prank(employee1);
        vm.expectRevert(
            abi.encodeWithSelector(EmployeeCreditToken.NotFactory.selector, employee1)
        );
        creditToken.addBurnerFromFactory(newMarket);
    }

    // ─────────────────────────────────────────────────────────────────────
    // View Functions
    // ─────────────────────────────────────────────────────────────────────

    function test_TotalCirculating() public {
        vm.prank(admin);
        creditToken.mint(marketId, employee1, 100 * 1e18);

        vm.prank(mockMarket);
        creditToken.burn(marketId, employee1, 30 * 1e18, "trade");

        assertEq(creditToken.totalCirculating(marketId), 70 * 1e18);
    }

    function test_CreditsOf() public {
        vm.prank(admin);
        creditToken.mint(marketId, employee1, 100 * 1e18);

        assertEq(creditToken.creditsOf(employee1, marketId), 100 * 1e18);
    }
}
