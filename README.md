# Futurum

**Anonymous corporate prediction markets on Base**

Futurum reveals what your team actually believes—not what they say in meetings. Using LMSR-powered markets, organizations aggregate honest forecasts on strategy, deadlines, and risks without political pressure.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Network](https://img.shields.io/badge/network-Base%20Sepolia-blue)
![Status](https://img.shields.io/badge/status-MVP-green)

---

## The Problem

Corporate decisions suffer from:
- **Groupthink** — People agree with the boss
- **Politics** — Honest opinions are risky
- **Information silos** — The person who knows doesn't speak up

Traditional surveys and meetings don't capture real beliefs.

## The Solution

Futurum creates **anonymous prediction markets** where employees bet on outcomes:

> *"Will the product launch hit Q3 targets?"*  
> *"What's the probability the acquisition closes?"*

**How it works:**
1. Admin creates a market and mints credits to participants
2. Employees anonymously buy shares (Yes/No) using credits
3. Market price = collective probability estimate
4. When resolved, correct predictions profit

The LMSR mechanism ensures:
- ✅ Honest forecasting is incentive-compatible
- ✅ Prices reflect aggregated beliefs  
- ✅ No single person can cheaply manipulate

---

## Features

| Feature | Description |
|---------|-------------|
| **On-Chain Markets** | LMSR prediction markets deployed on Base |
| **Anonymous Trading** | Wallet-based, no names attached to predictions |
| **Admin Controls** | Create markets, mint credits, resolve outcomes |
| **Real-time Prices** | Live probability updates as trades occur |
| **Price Impact** | LMSR ensures fair pricing with slippage for large trades |

---

## Tech Stack

**Frontend**
- Next.js 16 (App Router)
- TypeScript
- Tailwind CSS
- RainbowKit + Wagmi (wallet connection)

**Smart Contracts** (Solidity, Foundry)
- `LMSRMarket.sol` — Core prediction market with LMSR pricing
- `MarketFactory.sol` — Creates and manages markets
- `EmployeeCreditToken.sol` — ERC1155 trading credits per market
- `MarketAdminNFT.sol` — ERC721 admin ownership
- `FUTToken.sol` — ERC20 for purchasing market credits

**Network**
- Base Sepolia (testnet)

---

## Project Structure

```
futurum/
├── contracts/
│   ├── src/
│   │   ├── LMSRMarket.sol         # LMSR prediction market
│   │   ├── MarketFactory.sol      # Market creation
│   │   ├── EmployeeCreditToken.sol # Trading credits (ERC1155)
│   │   ├── MarketAdminNFT.sol     # Admin NFT (ERC721)
│   │   ├── FUTToken.sol           # Platform token (ERC20)
│   │   └── libraries/
│   │       └── FixedPointMath.sol # LMSR math utilities
│   ├── script/
│   │   └── DeployMVP.s.sol        # Deployment script
│   └── test/                       # Foundry tests
├── src/
│   ├── app/
│   │   ├── page.tsx               # Landing page
│   │   ├── markets/               # Market list & detail
│   │   └── admin/                 # Create market, buy credits
│   ├── components/
│   │   ├── AppHeader.tsx
│   │   ├── ConnectWallet.tsx
│   │   ├── PriceChart.tsx
│   │   └── ui/                    # Shadcn components
│   └── lib/
│       └── contracts/             # ABIs, hooks, config
└── README.md
```

---

## Getting Started

### Prerequisites

- Node.js 18+
- [Foundry](https://book.getfoundry.sh/getting-started/installation)
- A wallet with Base Sepolia ETH

### Installation

```bash
# Clone
git clone https://github.com/yourusername/futurum.git
cd futurum

# Install dependencies
npm install

# Set up environment
cp .env.example .env
# Add your RPC URL and contract addresses to .env

# Run development server
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000)

### Smart Contract Deployment

```bash
cd contracts

# Install Foundry dependencies
forge install

# Deploy to Base Sepolia
forge script script/DeployMVP.s.sol --rpc-url $BASE_SEPOLIA_RPC --broadcast
```

---

## How LMSR Works

The **Logarithmic Market Scoring Rule** is a market maker that:

```
Cost Function:    C(q) = b × ln(Σ exp(qᵢ / b))
Price Function:   P(i) = exp(qᵢ / b) / Σ exp(qⱼ / b)
```

Where:
- `b` = liquidity parameter (higher = less price impact)
- `q` = shares outstanding per outcome
- `P(i)` = current price/probability for outcome i

**Key properties:**
- Prices always sum to 100%
- Small trades are cheap, large trades have slippage
- Proper scoring rule — honesty is optimal strategy

---

## Screenshots

*Coming soon*

---

## Roadmap

- [x] LMSR smart contracts
- [x] Market creation & trading UI
- [x] Wallet integration (RainbowKit)
- [x] Admin controls (mint credits, resolve)
- [ ] Claim payouts after resolution
- [ ] Historical price charts (event indexing)
- [ ] Mainnet deployment
- [ ] Mobile optimization

---

## Team

Built for [Hackathon Name] 2026

---

## License

MIT
