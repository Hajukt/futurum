# Futurum - Corporate Prediction Market Platform

A high-end corporate SaaS for information aggregation using Robin Hanson's Logarithmic Market Scoring Rule (LMSR). Replace traditional consulting with real-time prediction markets that capture the "watercooler truth" anonymously.

## Project Vision

Futurum enables organizations to aggregate internal forecasts on strategic questions:
- "Will the product launch meet Q3 targets?"
- "What's the probability of successful acquisition?"
- Conditional markets (Futarchy): "If Strategy A is chosen, what is P(success)?"

**Key Principles:**
- Use "Forecast," "Probability," "Confidence" — avoid gambling terminology
- Anonymous truth-telling to capture insights managers often miss
- Professional, data-driven aesthetic (Stripe/Linear style)

## Tech Stack

- **Frontend:** Next.js 16 (App Router), TypeScript, Tailwind CSS, Shadcn UI
- **Math Engine:** `decimal.js` for high-precision LMSR calculations
- **Testing:** Vitest
- **Blockchain (planned):** Solidity on Base/Polygon for settlement layer

## Project Structure

```
futurum/
├── lib/
│   ├── lmsr.ts              # LMSR Math Engine (COMPLETE ✅)
│   └── tests/
│       └── lmsr.test.ts     # 31 unit tests (ALL PASSING ✅)
├── src/
│   ├── app/
│   │   ├── page.tsx         # Home page
│   │   └── forecast/
│   │       └── demo/
│   │           └── page.tsx # ForecastSlider demo page
│   ├── components/
│   │   ├── forecast/
│   │   │   └── ForecastSlider.tsx  # Trading interface (COMPLETE ✅)
│   │   └── ui/              # Shadcn components
│   └── lib/
│       └── utils.ts         # Shadcn utilities
├── contracts/               # (TODO) Solidity vault & ledger
└── .cursorrules             # AI coding guidelines
```

## Getting Started

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Run tests
npm run test

# Build for production
npm run build
```

Open [http://localhost:3000/forecast/demo](http://localhost:3000/forecast/demo) to see the ForecastSlider in action.

## LMSR Math Engine (`lib/lmsr.ts`)

### Core Formulas

```
Cost Function:     C(q) = b × ln( Σ exp(qᵢ / b) )
Price/Probability: P(i) = exp(qᵢ / b) / Σ exp(qⱼ / b)
```

Where:
- `b` = Liquidity Parameter (the "Research Subsidy" — higher b = more stable prices)
- `q` = Array of shares outstanding for each outcome
- `n` = Number of possible outcomes

### Available Functions

```typescript
import {
  calculateCost,           // C(q) → total market cost
  calculatePrices,         // P(q) → probabilities for all outcomes
  calculateTradeCost,      // C(q_new) - C(q_old) → cost of a trade
  calculateSharesForProbability,  // Inverse: target P → shares needed
  toFixedPoint,            // Decimal → 18-decimal string (Solidity)
  fromFixedPoint,          // 18-decimal string → Decimal
} from "@/lib/lmsr";
```

### Example: Binary Market

```typescript
const b = "100";  // Liquidity parameter
const q = ["0", "0"];  // Initial state: 50/50

// Get current probabilities
const prices = calculatePrices(q, b);
// → [0.5, 0.5]

// Cost to move from 50% to 70%
const sharesNeeded = calculateSharesForProbability("0.7", b);
// → ~84.73 shares

const newQ = [sharesNeeded.toString(), "0"];
const cost = calculateTradeCost(q, newQ, b);
// → ~51.08 units
```

### Numerical Stability

The engine uses the **log-sum-exp trick** to prevent overflow:
```
ln(Σ exp(xᵢ)) = max(x) + ln(Σ exp(xᵢ - max(x)))
```

This allows handling extreme cases like `b = 0.0001` without numerical issues.

## ForecastSlider Component

Location: `src/components/forecast/ForecastSlider.tsx`

### Props

```typescript
interface ForecastSliderProps {
  question: string;                    // Market question
  currentShares: [string, string];     // [q_yes, q_no]
  liquidityParameter: string;          // b parameter
  currency?: string;                   // Default: "USD"
  outcomeLabels?: [string, string];    // Default: ["Yes", "No"]
  onSubmit?: (data) => void;           // Callback with trade details
  isSubmitting?: boolean;              // Loading state
}
```

### Features

- Real-time cost calculation as slider moves
- Circular probability gauge
- Market impact indicator (Minimal/Moderate/Significant)
- 280-character anonymous reasoning field
- Professional, consulting-grade aesthetic

## Implementation Roadmap

### ✅ Phase 1: Engine First (COMPLETE)
- [x] `lib/lmsr.ts` with high-precision calculations
- [x] 31 unit tests covering edge cases
- [x] Fixed-point conversion for Solidity compatibility

### ✅ Phase 2: Trading Interface (COMPLETE)
- [x] `ForecastSlider` component with Shadcn UI
- [x] Real-time cost/shares calculation
- [x] Demo page at `/forecast/demo`

### 🔲 Phase 3: Market Setup (TODO)
- [ ] Admin UI to create markets
- [ ] Deposit "Research Subsidy" (b parameter)
- [ ] Set resolution date and criteria

### 🔲 Phase 4: Backend & Database (TODO)
- [ ] API routes for market CRUD
- [ ] User authentication (anonymous forecasting)
- [ ] Trade history and analytics

### 🔲 Phase 5: Blockchain Integration (TODO)
- [ ] `contracts/Hanson.sol` — Vault & Share Ledger
- [ ] Store share counts (q) on-chain
- [ ] Escrow funds for payouts
- [ ] UI provides quote → Contract verifies within slippage

## Testing

```bash
# Run all tests
npm run test

# Run tests in watch mode
npm run test:watch

# Run tests once (CI)
npm run test:run
```

### Test Coverage

| Category | Tests |
|----------|-------|
| Initial state (q=0) | Cost = b×ln(n), equal probabilities |
| 50% → 70% trade | Shares ≈ 84.73, cost ≈ 51.08 |
| Extreme values | Small b, large b, large q |
| Fixed-point conversion | Round-trip accuracy |
| Error handling | Invalid inputs |
| Mathematical properties | Monotonicity, bounds |

## Key Files for Collaborators

1. **`.cursorrules`** — AI coding guidelines and project context
2. **`lib/lmsr.ts`** — Core math engine (read this first)
3. **`lib/tests/lmsr.test.ts`** — Understand expected behavior
4. **`src/components/forecast/ForecastSlider.tsx`** — Main UI component

## Design Guidelines

- **Typography:** Clean, professional (Geist font)
- **Colors:** Neutral palette, minimal accent colors
- **Numbers:** Use `tabular-nums` for alignment
- **Labels:** Uppercase, tracking-wider for section headers
- **Avoid:** Gambling aesthetics, flashy animations, sports betting UI

## License

Private — Internal use only.
