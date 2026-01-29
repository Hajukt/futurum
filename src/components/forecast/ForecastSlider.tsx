"use client";

import * as React from "react";
import { useMemo, useState, useCallback } from "react";
import Decimal from "decimal.js";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  calculatePrices,
  calculateTradeCost,
} from "../../../lib/lmsr";

// Configure Decimal for UI calculations
Decimal.set({ precision: 50, rounding: Decimal.ROUND_HALF_UP });

interface ForecastSliderProps {
  /** Market question being forecasted */
  question: string;
  /** Current share quantities [q_yes, q_no] */
  currentShares: [string, string];
  /** Liquidity parameter (Research Subsidy) */
  liquidityParameter: string;
  /** Currency symbol for display */
  currency?: string;
  /** Outcome labels */
  outcomeLabels?: [string, string];
  /** Callback when user submits their forecast */
  onSubmit?: (data: {
    targetProbability: number;
    sharesNeeded: string;
    cost: string;
    reasoning: string;
  }) => void;
  /** Whether submission is in progress */
  isSubmitting?: boolean;
}

/**
 * Calculate the shares needed to move the market to a target probability.
 * For binary markets: given current [q1, q2] and target P for outcome 1,
 * find delta such that P([q1 + delta, q2], b) = targetP
 *
 * Solution: q1_new = q2 + b * ln(P / (1 - P))
 * delta = q1_new - q1
 */
function calculateSharesDelta(
  currentShares: [string, string],
  targetProbability: number,
  b: string
): Decimal {
  // Clamp probability to avoid ln(0) or ln(infinity)
  const clampedP = Math.max(0.001, Math.min(0.999, targetProbability));
  const p = new Decimal(clampedP);
  const bDecimal = new Decimal(b);
  const q1 = new Decimal(currentShares[0]);
  const q2 = new Decimal(currentShares[1]);

  // q1_new = q2 + b * ln(p / (1 - p))
  const q1New = q2.plus(bDecimal.times(p.div(new Decimal(1).minus(p)).ln()));

  // delta = q1_new - q1
  return q1New.minus(q1);
}

/**
 * ForecastSlider - A professional trading interface for adjusting probability forecasts.
 *
 * Features:
 * - Real-time cost calculation using LMSR
 * - Visual probability gauge
 * - Anonymous reasoning input
 * - Clean, consulting-grade aesthetic
 */
export function ForecastSlider({
  question,
  currentShares,
  liquidityParameter,
  currency = "USD",
  outcomeLabels = ["Yes", "No"],
  onSubmit,
  isSubmitting = false,
}: ForecastSliderProps) {
  // Calculate current probability from market state
  const currentProbability = useMemo(() => {
    try {
      const prices = calculatePrices(currentShares, liquidityParameter);
      return prices[0].toNumber();
    } catch {
      return 0.5;
    }
  }, [currentShares, liquidityParameter]);

  // Target probability state (initialized to current)
  const [targetProbability, setTargetProbability] = useState(
    Math.round(currentProbability * 100)
  );

  // Reasoning text
  const [reasoning, setReasoning] = useState("");

  // Calculate the trade details based on target probability
  const tradeDetails = useMemo(() => {
    const targetP = targetProbability / 100;

    // Calculate shares delta needed
    const sharesDelta = calculateSharesDelta(
      currentShares,
      targetP,
      liquidityParameter
    );

    // Calculate new shares state
    const newShares: [string, string] = [
      new Decimal(currentShares[0]).plus(sharesDelta).toString(),
      currentShares[1],
    ];

    // Calculate cost of trade
    let cost: Decimal;
    try {
      cost = calculateTradeCost(currentShares, newShares, liquidityParameter);
    } catch {
      cost = new Decimal(0);
    }

    return {
      sharesDelta,
      newShares,
      cost,
      isBuying: sharesDelta.greaterThan(0),
    };
  }, [targetProbability, currentShares, liquidityParameter]);

  // Handle slider change
  const handleSliderChange = useCallback((value: number[]) => {
    setTargetProbability(value[0]);
  }, []);

  // Handle form submission
  const handleSubmit = useCallback(() => {
    if (!onSubmit) return;

    onSubmit({
      targetProbability: targetProbability / 100,
      sharesNeeded: tradeDetails.sharesDelta.abs().toFixed(6),
      cost: tradeDetails.cost.toFixed(2),
      reasoning,
    });
  }, [onSubmit, targetProbability, tradeDetails, reasoning]);

  // Format probability change for display
  const probabilityChange = targetProbability - Math.round(currentProbability * 100);
  const isNoChange = Math.abs(probabilityChange) < 1;

  return (
    <Card className="w-full max-w-2xl border-0 shadow-lg">
      <CardHeader className="pb-4">
        <CardDescription className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Probability Forecast
        </CardDescription>
        <CardTitle className="text-xl font-semibold leading-tight tracking-tight">
          {question}
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-8">
        {/* Current Market State */}
        <div className="rounded-lg bg-muted/50 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Current Market Probability
              </p>
              <p className="mt-1 text-4xl font-light tracking-tight tabular-nums">
                {(currentProbability * 100).toFixed(1)}
                <span className="text-2xl text-muted-foreground">%</span>
              </p>
            </div>

            {/* Probability Gauge */}
            <div className="relative h-20 w-20">
              <svg className="h-20 w-20 -rotate-90 transform" viewBox="0 0 36 36">
                <path
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  className="text-muted"
                />
                <path
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeDasharray={`${currentProbability * 100}, 100`}
                  className="text-primary transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-sm font-semibold tabular-nums">
                  {outcomeLabels[0]}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Target Probability Slider */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium">
              Your Forecast
            </label>
            <div className="flex items-baseline gap-1">
              <span className="text-3xl font-light tabular-nums">
                {targetProbability}
              </span>
              <span className="text-lg text-muted-foreground">%</span>
              {!isNoChange && (
                <span
                  className={`ml-2 text-sm font-medium ${
                    probabilityChange > 0
                      ? "text-emerald-600"
                      : "text-rose-600"
                  }`}
                >
                  {probabilityChange > 0 ? "+" : ""}
                  {probabilityChange}%
                </span>
              )}
            </div>
          </div>

          <div className="px-1">
            <Slider
              value={[targetProbability]}
              onValueChange={handleSliderChange}
              min={1}
              max={99}
              step={1}
              className="w-full"
            />
            <div className="mt-2 flex justify-between text-xs text-muted-foreground">
              <span>1% ({outcomeLabels[1]} likely)</span>
              <span>50%</span>
              <span>99% ({outcomeLabels[0]} likely)</span>
            </div>
          </div>
        </div>

        {/* Trade Details */}
        <div className="grid grid-cols-2 gap-4">
          <div className="rounded-lg border bg-card p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {tradeDetails.isBuying ? "Cost to Buy" : "Return from Sale"}
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {tradeDetails.cost.abs().toFixed(2)}
              <span className="ml-1 text-sm font-normal text-muted-foreground">
                {currency}
              </span>
            </p>
          </div>

          <div className="rounded-lg border bg-card p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Shares {tradeDetails.isBuying ? "to Acquire" : "to Sell"}
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {tradeDetails.sharesDelta.abs().toFixed(2)}
              <span className="ml-1 text-sm font-normal text-muted-foreground">
                {outcomeLabels[0]}
              </span>
            </p>
          </div>
        </div>

        {/* Market Impact Indicator */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Market Impact</span>
            <span className="font-medium">
              {Math.abs(probabilityChange) < 5
                ? "Minimal"
                : Math.abs(probabilityChange) < 15
                  ? "Moderate"
                  : "Significant"}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={`h-full transition-all duration-300 ${
                Math.abs(probabilityChange) < 5
                  ? "bg-emerald-500"
                  : Math.abs(probabilityChange) < 15
                    ? "bg-amber-500"
                    : "bg-rose-500"
              }`}
              style={{ width: `${Math.min(Math.abs(probabilityChange) * 3, 100)}%` }}
            />
          </div>
        </div>

        {/* Anonymous Reasoning */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium">
              Analysis
              <span className="ml-1 text-xs font-normal text-muted-foreground">
                (Anonymous)
              </span>
            </label>
            <span className="text-xs text-muted-foreground tabular-nums">
              {reasoning.length}/280
            </span>
          </div>
          <Textarea
            value={reasoning}
            onChange={(e) => setReasoning(e.target.value.slice(0, 280))}
            placeholder="What information or reasoning supports your forecast? Your identity will remain anonymous."
            className="min-h-[100px] resize-none text-sm"
          />
        </div>

        {/* Submit Button */}
        <Button
          onClick={handleSubmit}
          disabled={isNoChange || isSubmitting}
          className="w-full"
          size="lg"
        >
          {isSubmitting ? (
            <span className="flex items-center gap-2">
              <svg
                className="h-4 w-4 animate-spin"
                viewBox="0 0 24 24"
                fill="none"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
              Processing...
            </span>
          ) : isNoChange ? (
            "Adjust forecast to submit"
          ) : (
            `Submit Forecast — ${tradeDetails.cost.abs().toFixed(2)} ${currency}`
          )}
        </Button>

        {/* Disclaimer */}
        <p className="text-center text-xs text-muted-foreground">
          Your forecast will be recorded anonymously. The cost reflects the
          market&apos;s liquidity and your conviction level.
        </p>
      </CardContent>
    </Card>
  );
}

export default ForecastSlider;
