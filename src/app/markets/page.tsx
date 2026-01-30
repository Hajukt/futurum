"use client";

import { useState } from "react";
import Link from "next/link";
import { useAccount, useReadContract } from "wagmi";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import {
  useAllMarkets,
  getMarketStatusLabel,
  LMSR_MARKET_ABI,
  MarketStatus,
} from "@/lib/contracts";

type TabType = "active" | "closed";

interface MarketInfo {
  address: `0x${string}`;
  question: string;
  outcomes: string[];
  prices: bigint[];
  status: number;
  marketId: bigint;
  endTime: bigint;
  isAdmin: boolean;
  hasCredits: boolean;
}

function MarketCard({ market }: { market: MarketInfo }) {
  const pYes = market.prices?.[0] ?? 0n;
  const pYesPct = ((Number(pYes) / 1e18) * 100).toFixed(0);
  const statusLabel = getMarketStatusLabel(market.status);
  const isExpired = market.endTime ? Number(market.endTime) * 1000 < Date.now() : false;

  const statusColors: Record<string, string> = {
    Created: "bg-yellow-500/10 text-yellow-400",
    Open: "bg-green-500/10 text-green-400",
    Closed: "bg-white/5 text-muted-foreground",
    Resolved: "bg-primary/10 text-primary",
  };

  const formatEndDate = (timestamp: bigint) => {
    const date = new Date(Number(timestamp) * 1000);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  return (
    <Link href={`/markets/${market.address}`}>
      <div className="rounded-2xl bg-white/[0.02] border border-white/[0.06] p-5 transition-all hover:bg-white/[0.04] hover:border-white/[0.1]">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 mb-2">
              <span className={`px-2.5 py-1 rounded-lg text-xs font-medium ${statusColors[statusLabel] || statusColors.Created}`}>
                {statusLabel}
              </span>
              {market.isAdmin && (
                <span className="px-2.5 py-1 rounded-lg text-xs font-medium bg-primary/10 text-primary">
                  Admin
                </span>
              )}
              {market.hasCredits && !market.isAdmin && (
                <span className="px-2.5 py-1 rounded-lg text-xs font-medium bg-blue-500/10 text-blue-400">
                  Participant
                </span>
              )}
              {isExpired && market.status === 1 && (
                <span className="px-2.5 py-1 rounded-lg text-xs font-medium bg-destructive/10 text-destructive">
                  Expired
                </span>
              )}
            </div>
            <h3 className="font-semibold text-lg leading-tight line-clamp-2">
              {market.question || "Loading..."}
            </h3>
            <div className="flex items-center gap-3 mt-2 text-sm text-muted-foreground">
              <span className="font-mono">
                #{market.marketId?.toString()}
              </span>
              {market.endTime > 0n && (
                <span>
                  Ends {formatEndDate(market.endTime)}
                </span>
              )}
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-3xl font-bold text-primary">
              {pYesPct}%
            </div>
            <div className="text-sm text-muted-foreground">
              {market.outcomes?.[0] || "Yes"}
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}

function MarketLoader({ 
  address, 
  userAddress,
  activeTab,
}: { 
  address: `0x${string}`; 
  userAddress: `0x${string}`;
  activeTab: TabType;
}) {
  const { data: question } = useReadContract({
    address,
    abi: LMSR_MARKET_ABI,
    functionName: "question",
  });

  const { data: outcomes } = useReadContract({
    address,
    abi: LMSR_MARKET_ABI,
    functionName: "getOutcomeLabels",
  });

  const { data: prices } = useReadContract({
    address,
    abi: LMSR_MARKET_ABI,
    functionName: "getPrices",
  });

  const { data: status } = useReadContract({
    address,
    abi: LMSR_MARKET_ABI,
    functionName: "status",
  });

  const { data: marketId } = useReadContract({
    address,
    abi: LMSR_MARKET_ABI,
    functionName: "marketId",
  });

  const { data: endTime } = useReadContract({
    address,
    abi: LMSR_MARKET_ABI,
    functionName: "endTime",
  });

  const { data: isAdmin } = useReadContract({
    address,
    abi: LMSR_MARKET_ABI,
    functionName: "isMarketAdmin",
    args: [userAddress],
  });

  const { data: employeeCredits } = useReadContract({
    address,
    abi: LMSR_MARKET_ABI,
    functionName: "getEmployeeCredits",
    args: [userAddress],
  });

  const hasCredits = employeeCredits !== undefined && employeeCredits > 0n;
  const isUserAdmin = isAdmin === true;
  const marketStatus = status as number | undefined;

  // Still loading
  if (isAdmin === undefined || employeeCredits === undefined || marketStatus === undefined) {
    return null;
  }

  // Only show if user is admin or has credits
  if (!isUserAdmin && !hasCredits) {
    return null;
  }

  // Filter by tab
  const isClosed = marketStatus === MarketStatus.Closed || marketStatus === MarketStatus.Resolved;
  
  if (activeTab === "active" && isClosed) {
    return null;
  }
  if (activeTab === "closed" && !isClosed) {
    return null;
  }

  const market: MarketInfo = {
    address,
    question: question as string || "",
    outcomes: (outcomes as string[]) || [],
    prices: (prices as bigint[]) || [],
    status: marketStatus,
    marketId: marketId as bigint ?? 0n,
    endTime: endTime as bigint ?? 0n,
    isAdmin: isUserAdmin,
    hasCredits,
  };

  return <MarketCard market={market} />;
}

export default function MarketsPage() {
  const { address, isConnected } = useAccount();
  const { data: marketAddresses, isLoading, error, refetch } = useAllMarkets();
  const [activeTab, setActiveTab] = useState<TabType>("active");

  if (!isConnected) {
    return (
      <main className="min-h-screen bg-background">
        <div
          className="pointer-events-none fixed inset-0 -z-10"
          style={{ background: "radial-gradient(ellipse 80% 50% at 50% -20%, rgba(0, 200, 200, 0.1), transparent)" }}
        />
        <AppHeader />
        <div className="mx-auto max-w-lg px-4 py-16">
          <div className="rounded-2xl bg-white/[0.02] border border-white/[0.06] p-8 text-center">
            <h2 className="text-xl font-semibold">Connect Wallet</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Connect your wallet to view markets you&apos;re participating in or administering.
            </p>
          </div>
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
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Your Markets</h1>
            <p className="mt-1 text-muted-foreground">
              Markets you&apos;re participating in or administering.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => refetch()} size="sm">
              Refresh
            </Button>
            <Button asChild size="sm">
              <Link href="/admin/markets/new">Create</Link>
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <div className="mb-6 flex gap-1 p-1 rounded-xl bg-white/[0.03] w-fit">
          <button
            onClick={() => setActiveTab("active")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === "active"
                ? "bg-white/10 text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Active
          </button>
          <button
            onClick={() => setActiveTab("closed")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === "closed"
                ? "bg-white/10 text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Closed
          </button>
        </div>

        {isLoading ? (
          <div className="rounded-2xl bg-white/[0.02] border border-white/[0.06] p-8 text-center">
            <p className="text-muted-foreground">Loading markets...</p>
          </div>
        ) : error ? (
          <div className="rounded-2xl bg-destructive/5 border border-destructive/20 p-8 text-center">
            <p className="text-destructive mb-4">Error loading markets</p>
            <Button variant="outline" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        ) : !marketAddresses || marketAddresses.length === 0 ? (
          <div className="rounded-2xl bg-white/[0.02] border border-white/[0.06] p-8 text-center">
            <h3 className="font-semibold mb-2">No markets yet</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Create your first prediction market or get invited to participate.
            </p>
            <Button asChild>
              <Link href="/admin/markets/new">Create Market</Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {[...marketAddresses].reverse().map((addr) => (
              <MarketLoader 
                key={addr} 
                address={addr as `0x${string}`} 
                userAddress={address!}
                activeTab={activeTab}
              />
            ))}
          </div>
        )}

        {activeTab === "closed" && (
          <p className="mt-6 text-center text-sm text-muted-foreground">
            Showing closed and resolved markets.
          </p>
        )}
      </div>
    </main>
  );
}
