# Futurum Smart Contracts

Solidity contracts for the Futurum corporate prediction market protocol.

## Beta vs Full Architecture

### MVP Contracts (Testnet)

| # | Contract | Purpose | Status |
|---|----------|---------|--------|
| 1 | `FUTToken.sol` | ERC20 protocol token (pay for credits) | ✅ Ready |
| 2 | `MarketCredit.sol` | ERC1155 market creation credits (like AWS credits) | ✅ Ready |
| 3 | `MarketAdminNFT.sol` | ERC721 per-market admin control | ✅ Ready |
| 4 | `EmployeeCreditToken.sol` | ERC1155 soulbound forecast credits (tokenId=marketId) | ✅ Ready |
| 5 | `LMSRMarket.sol` | On-chain LMSR trading, burns credits | ✅ Ready |
| 6 | `MarketFactory.sol` | Two-step: buy credits → redeem for markets | ✅ Ready |

**Skipped for testnet:**
- `ProtocolFeeRouter.sol` — FUT goes directly to treasury
- `PriceOracle.sol` — flat FUT pricing instead of USD-anchored

---

## MVP Architecture — Two-Step Market Creation

Like AWS credits: **prepay, then consume when ready.**

```
┌─────────────────────────────────────────────────────────────┐
│              STEP A: BUY CREDITS (Payment)                  │
└─────────────────────────────────────────────────────────────┘

  User approves FUT
         │
         ▼
  factory.buyCredits(3)
         │
         ├──► Transfers 3000 FUT to treasury
         └──► Mints 3 MarketCredits to user

  User now has 3 credits. Can configure markets at leisure.

┌─────────────────────────────────────────────────────────────┐
│              STEP B: REDEEM CREDIT (Create)                 │
└─────────────────────────────────────────────────────────────┘

  User configures market params (off-chain draft)
         │
         ▼
  factory.redeemCredit(question, outcomes, b, admin)
         │
         ├──► Burns 1 MarketCredit from user
         ├──► Deploys LMSRMarket
         ├──► Mints MarketAdminNFT to admin
         └──► Adds market as burner on EmployeeCreditToken

┌─────────────────────────────────────────────────────────────┐
│                     TRADING FLOW                            │
└─────────────────────────────────────────────────────────────┘

  Admin mints employee credits: employeeCredit.mint(marketId, employee, 100)
         │
         ▼
  Employee trades: market.submitTrade(outcomeIndex, shares)
         │
         ├──► Calculates LMSR cost
         ├──► Burns employee credits
         ├──► Updates shares
         └──► Emits TradeSubmitted event

┌─────────────────────────────────────────────────────────────┐
│                     CONTRACT DIAGRAM                        │
└─────────────────────────────────────────────────────────────┘

  ┌──────────────┐
  │   FUTToken   │ ◄─── buyCredits() pulls FUT
  └──────────────┘

  ┌──────────────┐     ┌──────────────┐
  │MarketFactory │────►│ MarketCredit │  (mints/burns creation credits)
  └──────┬───────┘     │   (ERC1155)  │
         │             └──────────────┘
         │
         ├────────────►┌──────────────┐
         │             │MarketAdminNFT│  (1 NFT per market)
         │             └──────────────┘
         │
         └────────────►┌──────────────┐     ┌──────────────┐
                       │  LMSRMarket  │────►│EmployeeCredit│
                       └──────────────┘     │   (ERC1155)  │
                                            └──────────────┘
```

### Benefits of Two-Step

| Problem | Solution |
|---------|----------|
| User wants to configure before paying | Configure in Step B, pay in Step A |
| Revert wastes time/gas | Credits are safe; redemption is cheap |
| No draft mode | Buy credits, create markets later |
| Hard to refund | Refund unused credits |
| Enterprise prepay | Buy N credits, consume over time |

## Token Model

### FUT Token (Monetary)
- **Purpose**: Settles protocol actions, enforces scarcity
- **Type**: ERC20, transferable, tradable
- **Burn**: Protocol burns FUT on market creation

### Market Admin NFT (Control)
- **Purpose**: Ownership of a single prediction market
- **Type**: ERC721, one NFT = one market
- **Permissions**: Set liquidity, mint employee tokens, resolve market

### Forecasting Token (Non-Monetary)
- **Purpose**: Right to move probabilities in LMSR markets
- **Type**: Soulbound ERC20 (non-transferable)
- **Usage**: Consumed when submitting trades

## LMSR Math

```
Cost Function:     C(q) = b × ln( Σ exp(qᵢ / b) )
Price/Probability: P(i) = exp(qᵢ / b) / Σ exp(qⱼ / b)
Trade Cost:        ΔC = C(q_new) - C(q_old)
```

- `b` = Liquidity parameter ("research subsidy")
- `q` = Array of shares per outcome
- Uses log-sum-exp trick for numerical stability

## Setup

### Prerequisites

- [Foundry](https://book.getfoundry.sh/getting-started/installation)

### Install

```bash
cd contracts

# Install Foundry dependencies
forge install OpenZeppelin/openzeppelin-contracts --no-commit
forge install foundry-rs/forge-std --no-commit

# Build
forge build

# Test
forge test -vvv
```

### Environment

Copy `.env.example` to `.env` and fill in:

```bash
BASE_SEPOLIA_RPC_URL=https://sepolia.base.org
BASESCAN_API_KEY=your_api_key
PRIVATE_KEY=0x...  # Deployer private key (testnet only!)
```

## Deploy

### MVP Deployment (Testnet)

```bash
cd contracts

# Install deps (first time)
forge install OpenZeppelin/openzeppelin-contracts --no-commit
forge install foundry-rs/forge-std --no-commit

# Build and test
forge build
forge test -vvv

# Load env
source .env

# Deploy all MVP contracts
forge script script/DeployMVP.s.sol:DeployMVP \
  --rpc-url $BASE_SEPOLIA_RPC_URL \
  --broadcast \
  --verify
```

This deploys:
- **FUT Token** — 10M initial supply
- **Market Credit** — ERC1155 creation credits
- **Admin NFT** — ERC721, 1 per market
- **Employee Credit** — ERC1155, tokenId = marketId
- **Market Factory** — 1000 FUT per credit

### Buy Credits & Create Market

```bash
export FUT_TOKEN=0x...
export MARKET_FACTORY=0x...

forge script script/DeployMVP.s.sol:BuyCreditsAndCreateMarket \
  --rpc-url $BASE_SEPOLIA_RPC_URL \
  --broadcast
```

### Grant Free Credits (Testing)

```bash
export MARKET_FACTORY=0x...
export RECIPIENT=0x...
export AMOUNT=5

forge script script/DeployMVP.s.sol:GrantFreeCredits \
  --rpc-url $BASE_SEPOLIA_RPC_URL \
  --broadcast
```

### Mint Employee Credits

```bash
export EMPLOYEE_CREDIT=0x...
export MARKET_ID=0
export EMPLOYEE_1=0x...

forge script script/DeployMVP.s.sol:MintEmployeeCredits \
  --rpc-url $BASE_SEPOLIA_RPC_URL \
  --broadcast
```

### Verify on Basescan

```bash
forge verify-contract <ADDRESS> src/FUTToken.sol:FUTToken \
  --chain base-sepolia \
  --etherscan-api-key $BASESCAN_API_KEY
```

## Testing

```bash
# Run all tests
forge test

# Run with verbosity
forge test -vvv

# Run specific test
forge test --match-test test_InitialPrices -vvv

# Gas report
forge test --gas-report

# Coverage
forge coverage
```

## Configuration

### Beta: Market Creation Fee (FuturumPayments)

```solidity
// Default: 1000 FUT
payments.setMarketCreationFee(1000 * 1e18);

// Or make it free for testing
payments.setMarketCreationFee(0);
```

### Beta: Change Treasury

```solidity
payments.setTreasury(0xNewTreasuryAddress);
```

---

### Full (Future): Fee Split (ProtocolFeeRouter)

Default: 40% burn, 40% treasury, 20% liquidity reserve.

```solidity
feeRouter.setFeeSplit(
    4000,  // burnBps (40%)
    4000,  // treasuryBps (40%)
    2000   // liquidityBps (20%)
);
```

### Full (Future): Market Creation Fee (MarketFactory)

```solidity
// Set fee in USD (18 decimals)
factory.setMarketCreationFee(500 * 1e18); // $500
```

### Full (Future): Price Oracle

```solidity
// Manual price update (for testnet)
priceOracle.updatePrice(1e18); // $1.00 per FUT

// For mainnet, integrate Chainlink
priceOracle.setChainlinkFeed(0x...);
priceOracle.setUseChainlink(true);
```

## Security Considerations

1. **FUT Token**: Only authorized minters can mint; anyone can burn their own tokens
2. **Forecasting Token**: Non-transferable (soulbound); only market admins can mint
3. **Market Admin**: Only NFT holder can control their market
4. **Oracle**: Price staleness check prevents using outdated prices
5. **Reentrancy**: LMSRMarket uses ReentrancyGuard for trade submission

## Gas Optimization Notes

- LMSR uses fixed-point math with Taylor series for exp/ln
- Trade cost calculation is O(n) where n = number of outcomes
- Consider using assembly for hot paths in production

## License

MIT
