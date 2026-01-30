// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {FUTToken} from "../src/FUTToken.sol";
import {MarketCredit} from "../src/MarketCredit.sol";
import {MarketAdminNFT} from "../src/MarketAdminNFT.sol";
import {EmployeeCreditToken} from "../src/EmployeeCreditToken.sol";
import {MarketFactory} from "../src/MarketFactory.sol";

/**
 * @title DeployMVP
 * @notice MVP deployment for testnet — two-step market creation
 *
 * Contracts deployed:
 * 1. FUTToken — protocol token (pay for credits)
 * 2. MarketCredit — ERC1155 market creation credits
 * 3. MarketAdminNFT — per-market admin control
 * 4. EmployeeCreditToken — ERC1155 forecast credits
 * 5. MarketFactory — buy credits, redeem for markets
 *
 * Run with:
 *   forge script script/DeployMVP.s.sol:DeployMVP \
 *     --rpc-url $BASE_SEPOLIA_RPC_URL \
 *     --broadcast \
 *     --verify
 */
contract DeployMVP is Script {
    // Configuration
    uint256 constant INITIAL_FUT_SUPPLY = 10_000_000 * 1e18; // 10M FUT
    uint256 constant CREDIT_PRICE_FUT = 1000 * 1e18;         // 1000 FUT per credit

    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);
        address treasury = vm.envOr("TREASURY", deployer); // Use TREASURY env var or fallback to deployer

        console.log("=== Futurum MVP Deployment ===");
        console.log("Deployer:", deployer);
        console.log("Treasury:", treasury);
        console.log("");

        vm.startBroadcast(deployerPrivateKey);

        // 1. Deploy FUT Token
        FUTToken futToken = new FUTToken(INITIAL_FUT_SUPPLY, deployer);
        console.log("1. FUT Token:           ", address(futToken));

        // 2. Deploy Market Credit (ERC1155)
        MarketCredit marketCredit = new MarketCredit();
        console.log("2. Market Credit:       ", address(marketCredit));

        // 3. Deploy Market Admin NFT
        MarketAdminNFT adminNFT = new MarketAdminNFT();
        console.log("3. Admin NFT:           ", address(adminNFT));

        // 4. Deploy Employee Credit Token (ERC1155)
        EmployeeCreditToken employeeCredit = new EmployeeCreditToken(address(adminNFT));
        console.log("4. Employee Credits:    ", address(employeeCredit));

        // 5. Deploy Market Factory
        MarketFactory factory = new MarketFactory(
            address(futToken),
            treasury,           // Treasury from env or deployer
            CREDIT_PRICE_FUT    // 1000 FUT per credit
        );
        console.log("5. Market Factory:      ", address(factory));

        // ─────────────────────────────────────────────────────────────────
        // Configure contracts
        // ─────────────────────────────────────────────────────────────────

        console.log("");
        console.log("Configuring contracts...");

        // MarketCredit: set factory
        marketCredit.setFactory(address(factory));
        console.log("   - MarketCredit.setFactory done");

        // AdminNFT: set factory
        adminNFT.setFactory(address(factory));
        console.log("   - AdminNFT.setFactory done");

        // EmployeeCredit: set factory
        employeeCredit.setFactory(address(factory));
        console.log("   - EmployeeCredit.setFactory done");

        // Factory: set all contracts
        factory.setContracts(
            address(marketCredit),
            address(adminNFT),
            address(employeeCredit)
        );
        console.log("   - Factory.setContracts done");

        vm.stopBroadcast();

        // ─────────────────────────────────────────────────────────────────
        // Summary
        // ─────────────────────────────────────────────────────────────────

        console.log("");
        console.log("=== Deployment Summary ===");
        console.log("");
        console.log("FUT_TOKEN=", address(futToken));
        console.log("MARKET_CREDIT=", address(marketCredit));
        console.log("ADMIN_NFT=", address(adminNFT));
        console.log("EMPLOYEE_CREDIT=", address(employeeCredit));
        console.log("MARKET_FACTORY=", address(factory));
        console.log("");
        console.log("Initial FUT Supply:    ", INITIAL_FUT_SUPPLY / 1e18, "FUT");
        console.log("Credit Price:          ", CREDIT_PRICE_FUT / 1e18, "FUT");
        console.log("Treasury:              ", treasury);
        console.log("");
        console.log("=== Two-Step Flow ===");
        console.log("Step A: buyCredits(n) - pay n * 1000 FUT, receive n credits");
        console.log("Step B: redeemCredit(params) - burn 1 credit, create market");
    }
}

/**
 * @title BuyCreditsAndCreateMarket
 * @notice Example: buy credits then create a market
 */
contract BuyCreditsAndCreateMarket is Script {
    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);

        address futTokenAddr = vm.envAddress("FUT_TOKEN");
        address factoryAddr = vm.envAddress("MARKET_FACTORY");

        FUTToken futToken = FUTToken(futTokenAddr);
        MarketFactory factory = MarketFactory(factoryAddr);

        console.log("=== Buy Credits & Create Market ===");
        console.log("Deployer:", deployer);

        vm.startBroadcast(deployerPrivateKey);

        // Step A: Buy 1 credit
        uint256 creditPrice = factory.creditPriceFut();
        console.log("Credit price:", creditPrice / 1e18, "FUT");

        futToken.approve(address(factory), creditPrice);
        factory.buyCredits(1);
        console.log("Bought 1 credit");

        // Check balance
        uint256 credits = factory.creditsOf(deployer);
        console.log("Credits balance:", credits);

        // Step B: Redeem credit to create market
        string[] memory outcomes = new string[](2);
        outcomes[0] = "Yes";
        outcomes[1] = "No";

        // End time: 30 days from now
        uint256 endTime = block.timestamp + 30 days;

        (uint256 marketId, address marketAddr) = factory.redeemCredit(
            "Will ETH reach $10,000 by end of 2026?",
            outcomes,
            100 * 1e18, // b = 100
            endTime,    // Market ends in 30 days
            deployer    // Admin = deployer
        );

        vm.stopBroadcast();

        console.log("");
        console.log("=== Market Created ===");
        console.log("Market ID:     ", marketId);
        console.log("Market Address:", marketAddr);
        console.log("Credits left:  ", factory.creditsOf(deployer));
    }
}

/**
 * @title GrantFreeCredits
 * @notice Grant free credits for testing
 */
contract GrantFreeCredits is Script {
    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");

        address factoryAddr = vm.envAddress("MARKET_FACTORY");
        address recipient = vm.envAddress("RECIPIENT");
        uint256 amount = vm.envUint("AMOUNT");

        MarketFactory factory = MarketFactory(factoryAddr);

        console.log("Granting", amount, "free credits to", recipient);

        vm.startBroadcast(deployerPrivateKey);
        factory.grantCredits(recipient, amount);
        vm.stopBroadcast();

        console.log("Done. Balance:", factory.creditsOf(recipient));
    }
}

/**
 * @title MintEmployeeCredits
 * @notice Mint forecast credits to employees
 */
contract MintEmployeeCredits is Script {
    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");

        address employeeCreditAddr = vm.envAddress("EMPLOYEE_CREDIT");
        uint256 marketId = vm.envUint("MARKET_ID");

        EmployeeCreditToken employeeCredit = EmployeeCreditToken(employeeCreditAddr);

        // Test employees — replace with real addresses
        address[] memory employees = new address[](3);
        employees[0] = vm.envOr("EMPLOYEE_1", address(0));
        employees[1] = vm.envOr("EMPLOYEE_2", address(0));
        employees[2] = vm.envOr("EMPLOYEE_3", address(0));

        uint256 creditsPerEmployee = 1000 * 1e18;

        console.log("Minting credits for market", marketId);

        vm.startBroadcast(deployerPrivateKey);

        for (uint256 i = 0; i < employees.length; i++) {
            if (employees[i] != address(0)) {
                employeeCredit.ownerMint(marketId, employees[i], creditsPerEmployee);
                console.log("Minted", creditsPerEmployee / 1e18, "credits to", employees[i]);
            }
        }

        vm.stopBroadcast();
    }
}
