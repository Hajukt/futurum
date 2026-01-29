"use client";

import { useState } from "react";
import { ForecastSlider } from "@/components/forecast/ForecastSlider";

export default function ForecastDemoPage() {
  const [submittedData, setSubmittedData] = useState<{
    targetProbability: number;
    sharesNeeded: string;
    cost: string;
    reasoning: string;
  } | null>(null);

  // Demo market state
  // Starting with q = [0, 0] means 50/50 probability
  // b = 100 is a moderate liquidity parameter
  const demoMarket = {
    question:
      "Will the new product launch exceed Q3 revenue targets by December 2026?",
    currentShares: ["0", "0"] as [string, string],
    liquidityParameter: "100",
  };

  const handleSubmit = (data: {
    targetProbability: number;
    sharesNeeded: string;
    cost: string;
    reasoning: string;
  }) => {
    // Simulate API call
    console.log("Forecast submitted:", data);
    setSubmittedData(data);
  };

  return (
    <main className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      {/* Header */}
      <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
                />
              </svg>
            </div>
            <span className="font-semibold tracking-tight">Futurum</span>
          </div>
          <nav className="flex items-center gap-6 text-sm">
            <span className="text-muted-foreground">Markets</span>
            <span className="text-muted-foreground">Analytics</span>
            <span className="text-muted-foreground">Settings</span>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <div className="mx-auto max-w-5xl px-6 py-12">
        <div className="mb-8">
          <p className="text-sm font-medium uppercase tracking-wider text-muted-foreground">
            Internal Forecast Market
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            Q3 Product Launch Forecast
          </h1>
          <p className="mt-2 text-muted-foreground">
            Aggregate team confidence on meeting revenue targets. All forecasts
            are anonymous.
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-5">
          {/* Main Slider */}
          <div className="lg:col-span-3">
            <ForecastSlider
              question={demoMarket.question}
              currentShares={demoMarket.currentShares}
              liquidityParameter={demoMarket.liquidityParameter}
              currency="USD"
              outcomeLabels={["Yes", "No"]}
              onSubmit={handleSubmit}
            />
          </div>

          {/* Sidebar Info */}
          <div className="space-y-6 lg:col-span-2">
            {/* Market Details */}
            <div className="rounded-lg border bg-card p-6">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                Market Details
              </h3>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Research Subsidy</dt>
                  <dd className="font-medium tabular-nums">
                    {demoMarket.liquidityParameter} USD
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Resolution Date</dt>
                  <dd className="font-medium">Dec 31, 2026</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Total Forecasters</dt>
                  <dd className="font-medium tabular-nums">24</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Total Volume</dt>
                  <dd className="font-medium tabular-nums">1,247 USD</dd>
                </div>
              </dl>
            </div>

            {/* How It Works */}
            <div className="rounded-lg border bg-card p-6">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                How It Works
              </h3>
              <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
                <li className="flex gap-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium">
                    1
                  </span>
                  <span>
                    Move the slider to your estimated probability of success.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium">
                    2
                  </span>
                  <span>
                    The cost reflects how much the market must move to match
                    your view.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium">
                    3
                  </span>
                  <span>
                    If you&apos;re correct, you earn a return. If wrong, you
                    lose your stake.
                  </span>
                </li>
              </ul>
            </div>

            {/* Last Submitted (if any) */}
            {submittedData && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-6 dark:border-emerald-900 dark:bg-emerald-950/50">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-emerald-800 dark:text-emerald-200">
                  Forecast Submitted
                </h3>
                <dl className="mt-4 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-emerald-700 dark:text-emerald-300">
                      Your Forecast
                    </dt>
                    <dd className="font-semibold text-emerald-900 dark:text-emerald-100">
                      {(submittedData.targetProbability * 100).toFixed(0)}%
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-emerald-700 dark:text-emerald-300">
                      Cost Paid
                    </dt>
                    <dd className="font-semibold text-emerald-900 dark:text-emerald-100">
                      {submittedData.cost} USD
                    </dd>
                  </div>
                  {submittedData.reasoning && (
                    <div className="mt-3 rounded bg-emerald-100 p-3 dark:bg-emerald-900/50">
                      <p className="text-xs text-emerald-800 dark:text-emerald-200">
                        &ldquo;{submittedData.reasoning}&rdquo;
                      </p>
                    </div>
                  )}
                </dl>
              </div>
            )}
          </div>
        </div>

        {/* Market Activity (Placeholder) */}
        <div className="mt-12">
          <h2 className="text-lg font-semibold tracking-tight">
            Recent Market Activity
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Anonymous forecasts from your team
          </p>

          <div className="mt-6 overflow-hidden rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                    Time
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                    Forecast
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                    Impact
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                    Reasoning
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                <tr>
                  <td className="px-4 py-3 text-muted-foreground">2h ago</td>
                  <td className="px-4 py-3 font-medium tabular-nums">65%</td>
                  <td className="px-4 py-3">
                    <span className="text-emerald-600">+5%</span>
                  </td>
                  <td className="max-w-xs truncate px-4 py-3 text-muted-foreground">
                    Early customer feedback has been very positive...
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 text-muted-foreground">4h ago</td>
                  <td className="px-4 py-3 font-medium tabular-nums">58%</td>
                  <td className="px-4 py-3">
                    <span className="text-emerald-600">+3%</span>
                  </td>
                  <td className="max-w-xs truncate px-4 py-3 text-muted-foreground">
                    Engineering milestone completed ahead of schedule.
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 text-muted-foreground">1d ago</td>
                  <td className="px-4 py-3 font-medium tabular-nums">52%</td>
                  <td className="px-4 py-3">
                    <span className="text-rose-600">-3%</span>
                  </td>
                  <td className="max-w-xs truncate px-4 py-3 text-muted-foreground">
                    Supply chain concerns may delay manufacturing...
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </main>
  );
}
