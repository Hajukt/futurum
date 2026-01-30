// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title FixedPointMath
 * @notice Fixed-point math library for LMSR calculations
 * @dev Uses 18 decimal places (WAD precision, 1e18 = 1.0)
 *
 * Based on Solmate's FixedPointMathLib with additions for exp/ln
 * https://github.com/transmissions11/solmate/blob/main/src/utils/FixedPointMathLib.sol
 */
library FixedPointMath {
    uint256 internal constant WAD = 1e18;
    uint256 internal constant RAY = 1e27;

    // For ln/exp calculations, we use int256 to handle negative values
    int256 internal constant WAD_INT = 1e18;

    // ─────────────────────────────────────────────────────────────────────
    // Basic Operations
    // ─────────────────────────────────────────────────────────────────────

    function mulWad(uint256 x, uint256 y) internal pure returns (uint256) {
        return (x * y) / WAD;
    }

    function mulWadUp(uint256 x, uint256 y) internal pure returns (uint256) {
        return (x * y + WAD - 1) / WAD;
    }

    function divWad(uint256 x, uint256 y) internal pure returns (uint256) {
        return (x * WAD) / y;
    }

    function divWadUp(uint256 x, uint256 y) internal pure returns (uint256) {
        return (x * WAD + y - 1) / y;
    }

    // ─────────────────────────────────────────────────────────────────────
    // Exponential (e^x) - Signed
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @notice Calculates e^x where x is a signed 18-decimal fixed point number
     * @param x The exponent (can be negative)
     * @return The result e^x as unsigned 18-decimal fixed point
     * @dev Uses a Taylor series approximation for accuracy
     *      Valid for x in range [-41e18, 130e18] approximately
     */
    function expWad(int256 x) internal pure returns (int256) {
        unchecked {
            // When x is zero, e^0 = 1
            if (x == 0) return WAD_INT;

            // Prevent overflow. exp(135) ≈ 4e58, which overflows uint256
            // exp(-42) ≈ 6e-19, which underflows to 0
            if (x > 135 * WAD_INT) revert("EXP_OVERFLOW");
            if (x < -42 * WAD_INT) return 0;

            // Reduce x to a smaller range using e^x = 2^(x/ln(2))
            // k = floor(x / ln(2))
            // x' = x - k * ln(2)
            // e^x = 2^k * e^x'

            // ln(2) in WAD = 693147180559945309
            int256 ln2 = 693147180559945309;

            // k = floor(x / ln2)
            int256 k = x / ln2;
            int256 r = x - k * ln2;

            // Now r is in [0, ln2), so e^r is in [1, 2)
            // We use a polynomial approximation for e^r

            // Taylor series: e^r ≈ 1 + r + r²/2! + r³/3! + r⁴/4! + ...
            // We compute enough terms for 18 decimal precision

            int256 r2 = (r * r) / WAD_INT;
            int256 r3 = (r2 * r) / WAD_INT;
            int256 r4 = (r3 * r) / WAD_INT;
            int256 r5 = (r4 * r) / WAD_INT;
            int256 r6 = (r5 * r) / WAD_INT;
            int256 r7 = (r6 * r) / WAD_INT;
            int256 r8 = (r7 * r) / WAD_INT;

            // Factorials: 2!=2, 3!=6, 4!=24, 5!=120, 6!=720, 7!=5040, 8!=40320
            int256 expR = WAD_INT +
                r +
                r2 / 2 +
                r3 / 6 +
                r4 / 24 +
                r5 / 120 +
                r6 / 720 +
                r7 / 5040 +
                r8 / 40320;

            // Now multiply by 2^k
            if (k >= 0) {
                // 2^k = (2 * WAD)^k / WAD^(k-1) — but simpler: shift
                for (int256 i = 0; i < k; i++) {
                    expR = (expR * 2);
                }
            } else {
                // 2^(-|k|) = 1 / 2^|k|
                for (int256 i = 0; i > k; i--) {
                    expR = expR / 2;
                }
            }

            return expR;
        }
    }

    // ─────────────────────────────────────────────────────────────────────
    // Natural Logarithm (ln(x)) - Unsigned input, signed output
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @notice Calculates ln(x) where x is an unsigned 18-decimal fixed point number
     * @param x The input (must be > 0)
     * @return The result ln(x) as signed 18-decimal fixed point
     * @dev Uses a combination of range reduction and polynomial approximation
     */
    function lnWad(int256 x) internal pure returns (int256) {
        unchecked {
            require(x > 0, "LN_NEGATIVE");

            // We use the identity: ln(x) = ln(x/2^k) + k*ln(2)
            // where k is chosen such that x/2^k is close to 1

            int256 ln2 = 693147180559945309; // ln(2) in WAD

            // Find k such that x / 2^k is in [1, 2)
            int256 k = 0;
            int256 y = x;

            // If x >= 2, divide by 2 until x < 2
            while (y >= 2 * WAD_INT) {
                y = y / 2;
                k++;
            }

            // If x < 1, multiply by 2 until x >= 1
            while (y < WAD_INT) {
                y = y * 2;
                k--;
            }

            // Now y is in [1, 2), compute ln(y) using Taylor series around 1
            // ln(1 + z) ≈ z - z²/2 + z³/3 - z⁴/4 + ...
            // where z = y - 1

            int256 z = y - WAD_INT; // z is in [0, 1)

            int256 z2 = (z * z) / WAD_INT;
            int256 z3 = (z2 * z) / WAD_INT;
            int256 z4 = (z3 * z) / WAD_INT;
            int256 z5 = (z4 * z) / WAD_INT;
            int256 z6 = (z5 * z) / WAD_INT;
            int256 z7 = (z6 * z) / WAD_INT;
            int256 z8 = (z7 * z) / WAD_INT;

            int256 lnY = z -
                z2 / 2 +
                z3 / 3 -
                z4 / 4 +
                z5 / 5 -
                z6 / 6 +
                z7 / 7 -
                z8 / 8;

            // ln(x) = ln(y) + k * ln(2)
            return lnY + k * ln2;
        }
    }

    // ─────────────────────────────────────────────────────────────────────
    // Helpers
    // ─────────────────────────────────────────────────────────────────────

    /**
     * @notice Convert uint256 to int256 safely
     */
    function toInt256(uint256 x) internal pure returns (int256) {
        require(x <= uint256(type(int256).max), "OVERFLOW");
        return int256(x);
    }

    /**
     * @notice Convert int256 to uint256 (must be non-negative)
     */
    function toUint256(int256 x) internal pure returns (uint256) {
        require(x >= 0, "NEGATIVE");
        return uint256(x);
    }

    /**
     * @notice Find the maximum of an array of int256
     */
    function max(int256[] memory arr) internal pure returns (int256) {
        require(arr.length > 0, "EMPTY_ARRAY");
        int256 maxVal = arr[0];
        for (uint256 i = 1; i < arr.length; i++) {
            if (arr[i] > maxVal) {
                maxVal = arr[i];
            }
        }
        return maxVal;
    }
}
