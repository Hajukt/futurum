/**
 * LMSR (Logarithmic Market Scoring Rule) Engine
 *
 * Implementation of Robin Hanson's LMSR for prediction markets.
 * Uses decimal.js for high-precision calculations.
 *
 * Formulas:
 * - Cost Function: C(q) = b * ln( Σ exp(q_i / b) )
 * - Price/Probability: P(i) = exp(q_i / b) / Σ exp(q_j / b)
 *
 * Where:
 * - b = Liquidity parameter (the "Research Subsidy")
 * - q = Array of total shares outstanding for each outcome
 */

import Decimal from "decimal.js";

// Configure Decimal.js for high precision
// We need enough precision for exp/ln calculations and 18-decimal fixed-point
Decimal.set({
  precision: 50,
  rounding: Decimal.ROUND_HALF_UP,
});

/**
 * Calculates the sum of exp(q_i / b) for all outcomes.
 * This is the core computation used in both cost and price functions.
 *
 * Uses the log-sum-exp trick for numerical stability:
 * ln(Σ exp(x_i)) = max(x) + ln(Σ exp(x_i - max(x)))
 *
 * @param q - Array of share quantities as decimal strings
 * @param b - Liquidity parameter as decimal string
 * @returns The sum Σ exp(q_i / b) as a Decimal
 */
function sumExp(q: string[], b: string): Decimal {
  const bDecimal = new Decimal(b);

  if (bDecimal.isZero()) {
    throw new Error("Liquidity parameter b cannot be zero");
  }

  if (bDecimal.isNegative()) {
    throw new Error("Liquidity parameter b must be positive");
  }

  if (q.length === 0) {
    throw new Error("At least one outcome is required");
  }

  // Calculate q_i / b for all outcomes
  const scaledQ = q.map((qi) => new Decimal(qi).div(bDecimal));

  // Find the maximum for numerical stability (log-sum-exp trick)
  const maxScaledQ = Decimal.max(...scaledQ);

  // Calculate Σ exp(q_i / b - max) to avoid overflow
  const sumExpShifted = scaledQ.reduce((sum, qi) => {
    return sum.plus(qi.minus(maxScaledQ).exp());
  }, new Decimal(0));

  // The actual sum is exp(max) * sumExpShifted
  return maxScaledQ.exp().times(sumExpShifted);
}

/**
 * Calculates the cost function C(q) for the current market state.
 *
 * C(q) = b * ln( Σ exp(q_i / b) )
 *
 * The cost function represents the total amount of currency the market maker
 * has collected. The cost of a trade is C(q_new) - C(q_old).
 *
 * @param q - Array of share quantities as decimal strings
 * @param b - Liquidity parameter as decimal string
 * @returns The cost C(q) as a Decimal
 */
export function calculateCost(q: string[], b: string): Decimal {
  const bDecimal = new Decimal(b);

  if (bDecimal.isZero()) {
    throw new Error("Liquidity parameter b cannot be zero");
  }

  if (bDecimal.isNegative()) {
    throw new Error("Liquidity parameter b must be positive");
  }

  if (q.length === 0) {
    throw new Error("At least one outcome is required");
  }

  // For numerical stability, use the log-sum-exp formula directly:
  // C(q) = b * (max(q_i/b) + ln(Σ exp(q_i/b - max(q_i/b))))
  const scaledQ = q.map((qi) => new Decimal(qi).div(bDecimal));
  const maxScaledQ = Decimal.max(...scaledQ);

  const sumExpShifted = scaledQ.reduce((sum, qi) => {
    return sum.plus(qi.minus(maxScaledQ).exp());
  }, new Decimal(0));

  // C(q) = b * (max + ln(sumExpShifted))
  return bDecimal.times(maxScaledQ.plus(sumExpShifted.ln()));
}

/**
 * Calculates the implied probabilities for all outcomes.
 *
 * P(i) = exp(q_i / b) / Σ exp(q_j / b)
 *
 * These are the current market prices/probabilities for each outcome.
 * The sum of all probabilities equals 1.
 *
 * @param q - Array of share quantities as decimal strings
 * @param b - Liquidity parameter as decimal string
 * @returns Array of probabilities as Decimals (summing to 1)
 */
export function calculatePrices(q: string[], b: string): Decimal[] {
  const bDecimal = new Decimal(b);

  if (bDecimal.isZero()) {
    throw new Error("Liquidity parameter b cannot be zero");
  }

  if (bDecimal.isNegative()) {
    throw new Error("Liquidity parameter b must be positive");
  }

  if (q.length === 0) {
    throw new Error("At least one outcome is required");
  }

  // For numerical stability, use softmax with max subtraction
  const scaledQ = q.map((qi) => new Decimal(qi).div(bDecimal));
  const maxScaledQ = Decimal.max(...scaledQ);

  // Calculate exp(q_i / b - max) for each outcome
  const expValues = scaledQ.map((qi) => qi.minus(maxScaledQ).exp());

  // Sum of all exp values
  const sumExpValues = expValues.reduce(
    (sum, exp) => sum.plus(exp),
    new Decimal(0)
  );

  // Probability = exp(q_i / b - max) / Σ exp(q_j / b - max)
  return expValues.map((exp) => exp.div(sumExpValues));
}

/**
 * Calculates the cost of making a trade (buying shares).
 *
 * TradeCost = C(q_new) - C(q_old)
 *
 * @param qBefore - Share quantities before the trade
 * @param qAfter - Share quantities after the trade
 * @param b - Liquidity parameter
 * @returns The cost of the trade as a Decimal
 */
export function calculateTradeCost(
  qBefore: string[],
  qAfter: string[],
  b: string
): Decimal {
  if (qBefore.length !== qAfter.length) {
    throw new Error("qBefore and qAfter must have the same length");
  }

  const costBefore = calculateCost(qBefore, b);
  const costAfter = calculateCost(qAfter, b);

  return costAfter.minus(costBefore);
}

/**
 * Given a target probability for an outcome in a binary market,
 * calculates the required share quantity difference.
 *
 * For binary markets: P(1) = exp(q1/b) / (exp(q1/b) + exp(q2/b))
 * If we set q2 = 0 as reference: q1 = b * ln(P / (1 - P))
 *
 * @param targetProbability - Desired probability (0 < p < 1)
 * @param b - Liquidity parameter
 * @returns The q1 value needed (with q2 = 0 as reference)
 */
export function calculateSharesForProbability(
  targetProbability: string,
  b: string
): Decimal {
  const p = new Decimal(targetProbability);
  const bDecimal = new Decimal(b);

  if (p.lte(0) || p.gte(1)) {
    throw new Error("Target probability must be between 0 and 1 (exclusive)");
  }

  // q1 = b * ln(p / (1 - p))
  return bDecimal.times(p.div(new Decimal(1).minus(p)).ln());
}

// =============================================================================
// Fixed-Point Conversion Utilities (for Solidity compatibility)
// =============================================================================

const FIXED_POINT_DECIMALS = 18;
const FIXED_POINT_MULTIPLIER = new Decimal(10).pow(FIXED_POINT_DECIMALS);

/**
 * Converts a Decimal value to an 18-decimal fixed-point string.
 *
 * Example: 1.0 -> "1000000000000000000"
 * Example: 0.5 -> "500000000000000000"
 *
 * This format is compatible with Solidity's uint256 representations
 * where 1e18 represents 1.0.
 *
 * @param value - The Decimal value to convert
 * @returns The fixed-point string representation
 */
export function toFixedPoint(value: Decimal): string {
  return value.times(FIXED_POINT_MULTIPLIER).toFixed(0);
}

/**
 * Converts an 18-decimal fixed-point string back to a Decimal.
 *
 * Example: "1000000000000000000" -> 1.0
 * Example: "500000000000000000" -> 0.5
 *
 * @param fixedPointValue - The fixed-point string
 * @returns The Decimal value
 */
export function fromFixedPoint(fixedPointValue: string): Decimal {
  return new Decimal(fixedPointValue).div(FIXED_POINT_MULTIPLIER);
}

/**
 * Converts an array of Decimal values to fixed-point strings.
 *
 * @param values - Array of Decimal values
 * @returns Array of fixed-point strings
 */
export function toFixedPointArray(values: Decimal[]): string[] {
  return values.map(toFixedPoint);
}

/**
 * Converts an array of fixed-point strings back to Decimals.
 *
 * @param fixedPointValues - Array of fixed-point strings
 * @returns Array of Decimal values
 */
export function fromFixedPointArray(fixedPointValues: string[]): Decimal[] {
  return fixedPointValues.map(fromFixedPoint);
}

// =============================================================================
// Convenience functions that return fixed-point strings directly
// =============================================================================

/**
 * Calculates the cost function and returns as fixed-point string.
 */
export function calculateCostFixedPoint(q: string[], b: string): string {
  return toFixedPoint(calculateCost(q, b));
}

/**
 * Calculates prices/probabilities and returns as fixed-point strings.
 */
export function calculatePricesFixedPoint(q: string[], b: string): string[] {
  return toFixedPointArray(calculatePrices(q, b));
}
