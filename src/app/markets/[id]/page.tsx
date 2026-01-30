"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useAccount } from "wagmi";
import { parseEther, formatEther } from "viem";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PriceChart } from "@/components/PriceChart";
import {
  useMarketData,
  useEmployeeCreditsForMarket,
  usePreviewTradeCost,
  useSubmitTrade,
  useIsMarketAdmin,
  useOpenMarket,
  useCloseMarket,
  useResolveMarket,
  useMintEmployeeCredits,
  getMarketStatusLabel,
  MarketStatus,
} from "@/lib/contracts";

function formatTimeRemaining(ms: number): string {
  if (ms <= 0) return "Expired";
  const days = Math.floor(ms / (1000 * 60 * 60 * 24));
  const hours = Math.floor((ms % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export default function MarketDetailPage() {
  const params = useParams();
  const marketAddress = typeof params.id === "string" ? (params.id as `0x${string}`) : undefined;
  const { address, isConnected } = useAccount();

  const {
    question,
    outcomes,
    prices,
    shares,
    status,
    liquidityParameter,
    marketId,
    endTime,
    canTrade,
    isLoading,
    error,
    refetch,
  } = useMarketData(marketAddress);

  const { data: employeeCredits, refetch: refetchCredits } = useEmployeeCreditsForMarket(marketAddress);
  const { data: isAdmin } = useIsMarketAdmin(marketAddress);

  const [selectedOutcome, setSelectedOutcome] = useState<0 | 1>(0);
  const [shareAmount, setShareAmount] = useState("10");

  const { submitTrade, isPending: isTrading, isConfirming: isConfirmingTrade, isSuccess: tradeSuccess } = useSubmitTrade(marketAddress);
  const { openMarket, isPending: isOpening, isConfirming: isConfirmingOpen, isSuccess: openSuccess } = useOpenMarket(marketAddress);
  const { closeMarket, isPending: isClosing, isConfirming: isConfirmingClose, isSuccess: closeSuccess } = useCloseMarket(marketAddress);
  const { resolveMarket, isPending: isResolving, isConfirming: isConfirmingResolve, isSuccess: resolveSuccess } = useResolveMarket(marketAddress);

  const [mintAddress, setMintAddress] = useState("");
  const [mintAmount, setMintAmount] = useState("1000");
  const { mintCredits, isPending: isMinting, isConfirming: isConfirmingMint, isSuccess: mintSuccess } = useMintEmployeeCredits();

  const sharesDelta = parseEther(shareAmount || "0");
  const { data: tradeCost } = usePreviewTradeCost(marketAddress, selectedOutcome, sharesDelta);
  
  // Current prices as percentages
  const yesPrice = prices?.[0] ? Number(prices[0]) / 1e18 : 0.5;
  const noPrice = prices?.[1] ? Number(prices[1]) / 1e18 : 0.5;

  useEffect(() => {
    if (tradeSuccess || openSuccess || closeSuccess || resolveSuccess || mintSuccess) {
      refetch();
      refetchCredits();
    }
  }, [tradeSuccess, openSuccess, closeSuccess, resolveSuccess, mintSuccess, refetch, refetchCredits]);

  const handleTrade = () => {
    if (!sharesDelta || sharesDelta === 0n || status !== MarketStatus.Open) return;
    submitTrade(selectedOutcome, sharesDelta);
  };

  const handleMintCredits = () => {
    if (!marketId || !mintAddress) return;
    const amount = parseEther(mintAmount || "1000");
    mintCredits(marketId, mintAddress as `0x${string}`, amount);
  };

  const statusLabel = getMarketStatusLabel(status);
  const isOpen = status === MarketStatus.Open;
  const isExpired = endTime ? Number(endTime) * 1000 < Date.now() : false;
  const tradingAllowed = canTrade === true;
  const hasCredits = employeeCredits && employeeCredits > 0n;

  if (!marketAddress) {
    return (
      <main className="min-h-screen bg-background">
        <AppHeader />
        <div className="mx-auto max-w-3xl px-4 py-12 text-center">
          <p className="text-muted-foreground">Invalid market address.</p>
          <Button asChild className="mt-4">
            <Link href="/markets">Back to markets</Link>
          </Button>
        </div>
      </main>
    );
  }

  if (isLoading) {
    return (
      <main className="min-h-screen bg-background">
        <AppHeader />
        <div className="mx-auto max-w-3xl px-4 py-12 text-center">
          <p className="text-muted-foreground">Loading market...</p>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen bg-background">
        <AppHeader />
        <div className="mx-auto max-w-3xl px-4 py-12 text-center">
          <p className="text-destructive mb-4">Error loading market</p>
          <Button asChild>
            <Link href="/markets">Back to markets</Link>
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background">
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        style={{ background: "radial-gradient(ellipse 80% 50% at 50% -20%, rgba(0, 200, 200, 0.1), transparent)" }}
      />
      <AppHeader />
      
      <div className="mx-auto max-w-3xl px-4 py-12">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-3">
            <span className={`px-2.5 py-1 rounded-lg text-xs font-medium ${
              isOpen ? "bg-green-500/10 text-green-400" :
              status === MarketStatus.Created ? "bg-yellow-500/10 text-yellow-400" :
              "bg-white/5 text-muted-foreground"
            }`}>
              {statusLabel}
            </span>
            {isExpired && isOpen && (
              <span className="px-2.5 py-1 rounded-lg text-xs font-medium bg-destructive/10 text-destructive">
                Expired
              </span>
            )}
            <span className="text-sm text-muted-foreground font-mono">
              #{marketId?.toString()}
            </span>
            {isAdmin && (
              <span className="px-2.5 py-1 rounded-lg text-xs font-medium bg-primary/10 text-primary">
                Admin
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {question || "Loading..."}
          </h1>
        </div>

        <div className="grid gap-6 lg:grid-cols-5">
          {/* Main Panel */}
          <div className="lg:col-span-3 space-y-6">
            {/* Price Chart */}
            <div className="rounded-2xl bg-white/[0.02] border border-white/[0.06] p-5">
              <h3 className="text-sm font-medium text-muted-foreground mb-4">Price Trend</h3>
              <PriceChart
                yesPrice={prices?.[0] ? (Number(prices[0]) / 1e18) * 100 : 50}
                noPrice={prices?.[1] ? (Number(prices[1]) / 1e18) * 100 : 50}
                yesLabel={outcomes?.[0] || "Yes"}
                noLabel={outcomes?.[1] || "No"}
              />
            </div>

            {/* Trading */}
            {isConnected && tradingAllowed && (
              <div className="rounded-2xl bg-white/[0.02] border border-white/[0.06] p-5">
                <h3 className="font-semibold mb-1">Make a Prediction</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  {hasCredits
                    ? `Balance: ${Number(formatEther(employeeCredits!)).toFixed(0)} credits`
                    : "You need credits to trade."}
                </p>
                
                <div className="space-y-4">
                  {/* Outcome Selection */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => setSelectedOutcome(0)}
                      disabled={!hasCredits}
                      className={`p-4 rounded-xl border-2 transition-all ${
                        selectedOutcome === 0
                          ? "border-green-500 bg-green-500/10"
                          : "border-white/10 bg-white/[0.02] hover:border-white/20"
                      } ${!hasCredits ? "opacity-50 cursor-not-allowed" : ""}`}
                    >
                      <div className="text-lg font-bold text-green-400">
                        {(yesPrice * 100).toFixed(0)}%
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {outcomes?.[0] || "Yes"}
                      </div>
                    </button>
                    <button
                      onClick={() => setSelectedOutcome(1)}
                      disabled={!hasCredits}
                      className={`p-4 rounded-xl border-2 transition-all ${
                        selectedOutcome === 1
                          ? "border-red-500 bg-red-500/10"
                          : "border-white/10 bg-white/[0.02] hover:border-white/20"
                      } ${!hasCredits ? "opacity-50 cursor-not-allowed" : ""}`}
                    >
                      <div className="text-lg font-bold text-red-400">
                        {(noPrice * 100).toFixed(0)}%
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {outcomes?.[1] || "No"}
                      </div>
                    </button>
                  </div>

                  {/* Share Amount */}
                  <div>
                    <Label className="text-sm text-muted-foreground">Shares to buy</Label>
                    <Input
                      type="number"
                      min="1"
                      placeholder="10"
                      value={shareAmount}
                      onChange={(e) => setShareAmount(e.target.value)}
                      disabled={!hasCredits}
                      className="mt-1"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Each share pays 1 credit if correct
                    </p>
                  </div>

                  {/* Cost Summary */}
                  {tradeCost !== undefined && sharesDelta > 0n && (
                    <div className="rounded-xl bg-white/[0.02] p-4 space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">You pay</span>
                        <span className="font-semibold">
                          {Number(formatEther(tradeCost)).toFixed(2)} credits
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">You get</span>
                        <span>
                          {shareAmount} {selectedOutcome === 0 ? outcomes?.[0] || "Yes" : outcomes?.[1] || "No"} shares
                        </span>
                      </div>
                      <div className="flex justify-between pt-2 border-t border-white/5">
                        <span className="text-muted-foreground">If {selectedOutcome === 0 ? outcomes?.[0] || "Yes" : outcomes?.[1] || "No"} wins</span>
                        <span className="text-green-400 font-semibold">
                          {shareAmount} credits (+{(Number(shareAmount) - Number(formatEther(tradeCost))).toFixed(2)} profit)
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">If {selectedOutcome === 0 ? outcomes?.[1] || "No" : outcomes?.[0] || "Yes"} wins</span>
                        <span className="text-red-400">
                          -{Number(formatEther(tradeCost)).toFixed(2)} credits
                        </span>
                      </div>
                      {tradeCost > (employeeCredits || 0n) && (
                        <div className="text-destructive text-xs mt-2">
                          Insufficient balance
                        </div>
                      )}
                    </div>
                  )}

                  <Button
                    onClick={handleTrade}
                    disabled={!hasCredits || isTrading || isConfirmingTrade || !sharesDelta || sharesDelta === 0n || (tradeCost && employeeCredits && tradeCost > employeeCredits)}
                    className="w-full"
                    size="lg"
                  >
                    {isTrading || isConfirmingTrade 
                      ? "Submitting..." 
                      : `Predict ${selectedOutcome === 0 ? outcomes?.[0] || "Yes" : outcomes?.[1] || "No"}`}
                  </Button>
                </div>
              </div>
            )}

            {!tradingAllowed && status === MarketStatus.Created && (
              <div className="rounded-2xl bg-yellow-500/5 border border-yellow-500/20 p-5">
                <p className="text-sm text-yellow-400">
                  Market not yet open. Admin needs to open it first.
                </p>
              </div>
            )}

            {isOpen && isExpired && (
              <div className="rounded-2xl bg-destructive/5 border border-destructive/20 p-5">
                <p className="text-sm text-destructive">
                  Market expired. Trading is closed.
                </p>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-2 space-y-6">
            {/* Details */}
            <div className="rounded-2xl bg-white/[0.02] border border-white/[0.06] p-5">
              <h3 className="text-sm font-medium text-muted-foreground mb-4">Details</h3>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Status</span>
                  <span>{statusLabel}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">End Date</span>
                  <span>
                    {endTime ? new Date(Number(endTime) * 1000).toLocaleDateString('en-US', {
                      month: 'short', day: 'numeric', year: 'numeric'
                    }) : "N/A"}
                  </span>
                </div>
                {endTime && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Time Left</span>
                    <span className={isExpired ? 'text-destructive' : 'text-green-400'}>
                      {formatTimeRemaining(Number(endTime) * 1000 - Date.now())}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Liquidity</span>
                  <span>{liquidityParameter ? formatEther(liquidityParameter) : "0"}</span>
                </div>
              </div>
            </div>

            {/* Admin Panel */}
            {isAdmin && (
              <div className="rounded-2xl bg-primary/5 border border-primary/20 p-5">
                <h3 className="font-semibold mb-4">Admin</h3>
                
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {status === MarketStatus.Created && (
                      <Button
                        size="sm"
                        onClick={() => openMarket()}
                        disabled={isOpening || isConfirmingOpen}
                      >
                        {isOpening || isConfirmingOpen ? "Opening..." : "Open"}
                      </Button>
                    )}
                    {status === MarketStatus.Open && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => closeMarket()}
                        disabled={isClosing || isConfirmingClose}
                      >
                        {isClosing || isConfirmingClose ? "Closing..." : "Close"}
                      </Button>
                    )}
                    {(status === MarketStatus.Open || status === MarketStatus.Closed) && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => resolveMarket(0)}
                          disabled={isResolving || isConfirmingResolve}
                        >
                          {outcomes?.[0] || "Yes"} wins
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => resolveMarket(1)}
                          disabled={isResolving || isConfirmingResolve}
                        >
                          {outcomes?.[1] || "No"} wins
                        </Button>
                      </>
                    )}
                  </div>

                  <div className="pt-4 border-t border-white/5 space-y-3">
                    <Label className="text-xs text-muted-foreground">Mint Credits</Label>
                    <Input
                      placeholder="0x..."
                      value={mintAddress}
                      onChange={(e) => setMintAddress(e.target.value)}
                      className="font-mono text-sm"
                    />
                    <Input
                      type="number"
                      placeholder="1000"
                      value={mintAmount}
                      onChange={(e) => setMintAmount(e.target.value)}
                    />
                    <Button
                      size="sm"
                      onClick={handleMintCredits}
                      disabled={!mintAddress || isMinting || isConfirmingMint || !marketId}
                      className="w-full"
                    >
                      {isMinting || isConfirmingMint ? "Minting..." : "Mint"}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mt-8">
          <Button variant="outline" asChild>
            <Link href="/markets">← Back</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
