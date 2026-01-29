/**
 * LMSR Engine Unit Tests
 *
 * Test cases verify:
 * 1. Initial state (all q = 0)
 * 2. Trade that moves probability from 50% to 70%
 * 3. Extreme values (very small b)
 * 4. Fixed-point conversion utilities
 * 5. Edge cases and error handling
 */

import { describe, it, expect } from "vitest";
import Decimal from "decimal.js";
import {
  calculateCost,
  calculatePrices,
  calculateTradeCost,
  calculateSharesForProbability,
  toFixedPoint,
  fromFixedPoint,
  toFixedPointArray,
  fromFixedPointArray,
  calculateCostFixedPoint,
  calculatePricesFixedPoint,
} from "../lmsr";

// Helper to check if two Decimals are approximately equal
function expectApproximatelyEqual(
  actual: Decimal,
  expected: Decimal | number | string,
  tolerance: number = 1e-10
): void {
  const expectedDecimal = new Decimal(expected);
  const diff = actual.minus(expectedDecimal).abs();
  expect(diff.lessThan(tolerance)).toBe(true);
}

describe("LMSR Engine", () => {
  // ==========================================================================
  // Test Case 1: Initial State (all q = 0)
  // ==========================================================================
  describe("Initial State (all q = 0)", () => {
    it("should calculate cost = b * ln(n) for n outcomes with q = 0", () => {
      const b = "100";

      // Binary market (2 outcomes)
      const costBinary = calculateCost(["0", "0"], b);
      const expectedBinary = new Decimal(b).times(new Decimal(2).ln());
      expectApproximatelyEqual(costBinary, expectedBinary);

      // Ternary market (3 outcomes)
      const costTernary = calculateCost(["0", "0", "0"], b);
      const expectedTernary = new Decimal(b).times(new Decimal(3).ln());
      expectApproximatelyEqual(costTernary, expectedTernary);
    });

    it("should return equal probabilities (1/n) for all outcomes when q = 0", () => {
      const b = "100";

      // Binary market
      const pricesBinary = calculatePrices(["0", "0"], b);
      expect(pricesBinary.length).toBe(2);
      expectApproximatelyEqual(pricesBinary[0], 0.5);
      expectApproximatelyEqual(pricesBinary[1], 0.5);

      // Ternary market
      const pricesTernary = calculatePrices(["0", "0", "0"], b);
      expect(pricesTernary.length).toBe(3);
      pricesTernary.forEach((price) => {
        expectApproximatelyEqual(price, 1 / 3);
      });
    });

    it("should have probabilities sum to 1", () => {
      const b = "100";
      const prices = calculatePrices(["0", "0", "0", "0"], b);
      const sum = prices.reduce((acc, p) => acc.plus(p), new Decimal(0));
      expectApproximatelyEqual(sum, 1);
    });
  });

  // ==========================================================================
  // Test Case 2: Trade from 50% to 70%
  // ==========================================================================
  describe("Trade from 50% to 70%", () => {
    const b = "100";

    it("should correctly calculate shares needed to move from 50% to 70%", () => {
      // P(1) = 0.7 means: q1 = b * ln(0.7 / 0.3) = b * ln(7/3)
      const sharesNeeded = calculateSharesForProbability("0.7", b);
      const expected = new Decimal(b).times(new Decimal(7).div(3).ln());
      expectApproximatelyEqual(sharesNeeded, expected);

      // Verify: approximately 84.73 shares for b=100
      expectApproximatelyEqual(sharesNeeded, 84.73, 0.01);
    });

    it("should result in 70%/30% probability after buying shares", () => {
      const sharesNeeded = calculateSharesForProbability("0.7", b);
      const q = [sharesNeeded.toString(), "0"];

      const prices = calculatePrices(q, b);
      expectApproximatelyEqual(prices[0], 0.7, 1e-9);
      expectApproximatelyEqual(prices[1], 0.3, 1e-9);
    });

    it("should calculate correct trade cost for 50% -> 70% move", () => {
      // Initial state: q = [0, 0]
      // Final state: q = [b * ln(7/3), 0]
      const qBefore = ["0", "0"];
      const sharesNeeded = calculateSharesForProbability("0.7", b);
      const qAfter = [sharesNeeded.toString(), "0"];

      const tradeCost = calculateTradeCost(qBefore, qAfter, b);

      // Expected cost:
      // C_before = b * ln(2)
      // C_after = b * ln(exp(ln(7/3)) + 1) = b * ln(7/3 + 1) = b * ln(10/3)
      // Trade cost = b * (ln(10/3) - ln(2)) = b * ln(10/6) = b * ln(5/3)
      const expected = new Decimal(b).times(new Decimal(5).div(3).ln());
      expectApproximatelyEqual(tradeCost, expected);

      // Approximately 51.08 for b=100
      expectApproximatelyEqual(tradeCost, 51.08, 0.01);
    });

    it("should handle reverse trade (70% -> 50%)", () => {
      const sharesNeeded = calculateSharesForProbability("0.7", b);
      const qBefore = [sharesNeeded.toString(), "0"];
      const qAfter = ["0", "0"];

      const tradeCost = calculateTradeCost(qBefore, qAfter, b);

      // Selling shares should return money (negative cost)
      const expected = new Decimal(b).times(new Decimal(5).div(3).ln()).neg();
      expectApproximatelyEqual(tradeCost, expected);
    });
  });

  // ==========================================================================
  // Test Case 3: Extreme Values (very small b)
  // ==========================================================================
  describe("Extreme Values", () => {
    describe("Very small liquidity parameter (b)", () => {
      it("should handle very small b with correct probabilities", () => {
        const smallB = "0.001";

        // With small b, even small q differences cause extreme probabilities
        const prices = calculatePrices(["0.001", "0"], smallB);

        // q1/b = 0.001/0.001 = 1
        // P(1) = exp(1) / (exp(1) + exp(0)) = e / (e + 1) ≈ 0.731
        const expectedP1 = new Decimal(1)
          .exp()
          .div(new Decimal(1).exp().plus(1));
        expectApproximatelyEqual(prices[0], expectedP1, 1e-9);
      });

      it("should produce extreme probabilities with small b", () => {
        const verySmallB = "0.01";
        // With q1 = 1, q2 = 0:
        // q1/b = 1/0.01 = 100
        // P(1) should be very close to 1
        const prices = calculatePrices(["1", "0"], verySmallB);

        // exp(100) / (exp(100) + exp(0)) ≈ 1 - 3.7e-44
        expect(prices[0].greaterThan(0.9999999)).toBe(true);
        expect(prices[1].lessThan(0.0000001)).toBe(true);
      });

      it("should maintain numerical stability with extremely small b", () => {
        const tinyB = "0.0001";

        // This would overflow without log-sum-exp trick
        // q/b = 10/0.0001 = 100000
        const prices = calculatePrices(["10", "0"], tinyB);

        // First outcome should be essentially 100%
        expect(prices[0].greaterThan(0.99999999999)).toBe(true);
        // Sum should still be 1
        const sum = prices[0].plus(prices[1]);
        expectApproximatelyEqual(sum, 1);
      });
    });

    describe("Very large liquidity parameter (b)", () => {
      it("should produce nearly equal probabilities with large b", () => {
        const largeB = "1000000";
        // With large b, price differences are dampened
        const prices = calculatePrices(["100", "0"], largeB);

        // Both should be close to 0.5
        // q1/b = 100/1000000 = 0.0001
        // P(1) = exp(0.0001) / (exp(0.0001) + 1) ≈ 0.50005
        expectApproximatelyEqual(prices[0], 0.5, 0.001);
        expectApproximatelyEqual(prices[1], 0.5, 0.001);
      });
    });

    describe("Large share quantities", () => {
      it("should handle large share quantities correctly", () => {
        const b = "100";
        const prices = calculatePrices(["10000", "9000"], b);

        // Difference in shares should matter
        // P(1) = exp(10000/100) / (exp(10000/100) + exp(9000/100))
        // = exp(100) / (exp(100) + exp(90))
        // = 1 / (1 + exp(-10))
        // ≈ 0.99995
        expect(prices[0].greaterThan(0.9999)).toBe(true);
      });
    });

    describe("Negative share quantities", () => {
      it("should handle negative shares (short positions)", () => {
        const b = "100";
        const prices = calculatePrices(["-50", "0"], b);

        // q1/b = -0.5
        // P(1) = exp(-0.5) / (exp(-0.5) + exp(0))
        // = 1 / (1 + exp(0.5))
        // ≈ 0.378
        expectApproximatelyEqual(prices[0], 0.378, 0.001);
      });
    });
  });

  // ==========================================================================
  // Test Case 4: Fixed-Point Conversion Utilities
  // ==========================================================================
  describe("Fixed-Point Conversion", () => {
    it("should convert 1.0 to 1e18", () => {
      const result = toFixedPoint(new Decimal(1));
      expect(result).toBe("1000000000000000000");
    });

    it("should convert 0.5 to 5e17", () => {
      const result = toFixedPoint(new Decimal(0.5));
      expect(result).toBe("500000000000000000");
    });

    it("should convert 0.123456789 correctly", () => {
      const result = toFixedPoint(new Decimal("0.123456789"));
      expect(result).toBe("123456789000000000");
    });

    it("should round to nearest integer", () => {
      const result = toFixedPoint(new Decimal("0.0000000000000000005")); // 0.5e-18
      expect(result).toBe("1"); // Rounds up
    });

    it("should convert from fixed-point back to decimal", () => {
      const fixedPoint = "1000000000000000000";
      const result = fromFixedPoint(fixedPoint);
      expectApproximatelyEqual(result, 1);
    });

    it("should handle round-trip conversion", () => {
      const original = new Decimal("0.123456789012345678");
      const fixedPoint = toFixedPoint(original);
      const roundTrip = fromFixedPoint(fixedPoint);
      expectApproximatelyEqual(roundTrip, original, 1e-18);
    });

    it("should convert arrays correctly", () => {
      const values = [new Decimal(0.5), new Decimal(0.3), new Decimal(0.2)];
      const fixedPoints = toFixedPointArray(values);

      expect(fixedPoints[0]).toBe("500000000000000000");
      expect(fixedPoints[1]).toBe("300000000000000000");
      expect(fixedPoints[2]).toBe("200000000000000000");
    });

    it("should integrate with price calculations", () => {
      const b = "100";
      const fixedPrices = calculatePricesFixedPoint(["0", "0"], b);

      // Both should be 0.5e18
      expect(fixedPrices[0]).toBe("500000000000000000");
      expect(fixedPrices[1]).toBe("500000000000000000");
    });

    it("should integrate with cost calculations", () => {
      const b = "100";
      const fixedCost = calculateCostFixedPoint(["0", "0"], b);

      // b * ln(2) ≈ 69.31
      // As fixed-point: 69.31e18 ≈ 69314718055994530944
      const expected = new Decimal(b).times(new Decimal(2).ln());
      const expectedFixed = toFixedPoint(expected);
      expect(fixedCost).toBe(expectedFixed);
    });
  });

  // ==========================================================================
  // Test Case 5: Error Handling
  // ==========================================================================
  describe("Error Handling", () => {
    it("should throw error for zero liquidity parameter", () => {
      expect(() => calculateCost(["0", "0"], "0")).toThrow(
        "Liquidity parameter b cannot be zero"
      );
      expect(() => calculatePrices(["0", "0"], "0")).toThrow(
        "Liquidity parameter b cannot be zero"
      );
    });

    it("should throw error for negative liquidity parameter", () => {
      expect(() => calculateCost(["0", "0"], "-100")).toThrow(
        "Liquidity parameter b must be positive"
      );
      expect(() => calculatePrices(["0", "0"], "-100")).toThrow(
        "Liquidity parameter b must be positive"
      );
    });

    it("should throw error for empty outcomes array", () => {
      expect(() => calculateCost([], "100")).toThrow(
        "At least one outcome is required"
      );
      expect(() => calculatePrices([], "100")).toThrow(
        "At least one outcome is required"
      );
    });

    it("should throw error for mismatched arrays in trade cost", () => {
      expect(() => calculateTradeCost(["0", "0"], ["0"], "100")).toThrow(
        "qBefore and qAfter must have the same length"
      );
    });

    it("should throw error for invalid target probability", () => {
      expect(() => calculateSharesForProbability("0", "100")).toThrow(
        "Target probability must be between 0 and 1"
      );
      expect(() => calculateSharesForProbability("1", "100")).toThrow(
        "Target probability must be between 0 and 1"
      );
      expect(() => calculateSharesForProbability("-0.5", "100")).toThrow(
        "Target probability must be between 0 and 1"
      );
      expect(() => calculateSharesForProbability("1.5", "100")).toThrow(
        "Target probability must be between 0 and 1"
      );
    });
  });

  // ==========================================================================
  // Additional Mathematical Properties
  // ==========================================================================
  describe("Mathematical Properties", () => {
    it("should satisfy cost monotonicity (buying shares increases cost)", () => {
      const b = "100";
      const q1 = ["50", "30"];
      const q2 = ["60", "30"]; // More shares of outcome 1

      const cost1 = calculateCost(q1, b);
      const cost2 = calculateCost(q2, b);

      expect(cost2.greaterThan(cost1)).toBe(true);
    });

    it("should satisfy price bounds (0 < P(i) < 1)", () => {
      const b = "100";
      const prices = calculatePrices(["1000", "-500", "200"], b);

      prices.forEach((price) => {
        expect(price.greaterThan(0)).toBe(true);
        expect(price.lessThan(1)).toBe(true);
      });
    });

    it("should handle single outcome market (price = 1)", () => {
      const b = "100";
      const prices = calculatePrices(["50"], b);

      expect(prices.length).toBe(1);
      expectApproximatelyEqual(prices[0], 1);
    });

    it("should demonstrate LMSR bounded loss property", () => {
      // The maximum loss for the market maker is bounded by b * ln(n)
      // This is the cost at q = 0 (initial subsidy)
      const b = "100";
      const n = 5;
      const initialCost = calculateCost(
        Array(n).fill("0"),
        b
      );
      const expectedMaxLoss = new Decimal(b).times(new Decimal(n).ln());

      expectApproximatelyEqual(initialCost, expectedMaxLoss);

      // After any sequence of trades, if one outcome wins,
      // market maker loss <= b * ln(n)
    });
  });
});
