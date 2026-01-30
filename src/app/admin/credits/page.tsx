"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useAccount } from "wagmi";
import { useQueryClient } from "@tanstack/react-query";
import { formatEther } from "viem";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  useFutBalance,
  useFutAllowance,
  useApproveFut,
  useCreditPrice,
  useUserCredits,
  useBuyCredits,
  useContractAddresses,
} from "@/lib/contracts";

export default function BuyCreditsPage() {
  const { address, isConnected } = useAccount();
  const addresses = useContractAddresses();
  const queryClient = useQueryClient();

  // Contract reads
  const { data: futBalance, refetch: refetchBalance } = useFutBalance();
  const { data: creditPrice } = useCreditPrice();
  const { data: userCredits, refetch: refetchCredits } = useUserCredits();
  const { data: futAllowance, refetch: refetchAllowance } = useFutAllowance(addresses.marketFactory);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Contract writes
  const { approve, isPending: isApproving, isConfirming: isConfirmingApprove, isSuccess: approveSuccess } = useApproveFut();
  const { buyCredits, isPending: isBuying, isConfirming: isConfirmingBuy, isSuccess: buySuccess } = useBuyCredits();

  // Form state
  const [creditsToBuy, setCreditsToBuy] = useState("1");

  const handleRefreshWallet = async () => {
    setIsRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ['readContract'] });
    await Promise.all([refetchBalance(), refetchCredits(), refetchAllowance()]);
    setTimeout(() => setIsRefreshing(false), 500);
  };

  // Refetch data after successful transactions
  useEffect(() => {
    if (approveSuccess) {
      refetchAllowance();
    }
  }, [approveSuccess, refetchAllowance]);

  useEffect(() => {
    if (buySuccess) {
      refetchCredits();
      refetchAllowance();
      refetchBalance();
    }
  }, [buySuccess, refetchCredits, refetchAllowance, refetchBalance]);

  // Computed values
  const creditPriceFormatted = creditPrice ? formatEther(creditPrice) : "0";
  const totalCostForCredits = creditPrice ? creditPrice * BigInt(creditsToBuy || "1") : 0n;
  const hasEnoughFut = futBalance && totalCostForCredits <= futBalance;
  const hasEnoughAllowance = futAllowance && totalCostForCredits <= futAllowance;

  const handleApprove = () => {
    if (!creditPrice) return;
    approve(addresses.marketFactory, creditPrice * 1000n);
  };

  const handleBuyCredits = () => {
    const amount = BigInt(creditsToBuy || "1");
    buyCredits(amount);
  };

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
              Connect your wallet to buy credits.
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
      
      <div className="mx-auto max-w-lg px-4 py-12">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold tracking-tight">Buy Credits</h1>
          <p className="mt-2 text-muted-foreground">
            Purchase market creation credits with FUT tokens.
          </p>
        </div>

        {/* Wallet Card */}
        <div className="rounded-2xl bg-white/[0.02] border border-white/[0.06] p-5 mb-4">
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-medium text-muted-foreground">Your Wallet</span>
            <button
              onClick={handleRefreshWallet}
              disabled={isRefreshing}
              className="p-2 rounded-lg hover:bg-white/5 transition-colors disabled:opacity-50"
            >
              <svg
                className={`w-4 h-4 text-muted-foreground ${isRefreshing ? 'animate-spin' : ''}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
            </button>
          </div>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">FUT Balance</span>
              <span className="font-semibold">
                {futBalance ? Number(formatEther(futBalance)).toLocaleString() : "0"} FUT
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Market Credits</span>
              <span className="font-semibold text-primary">
                {userCredits?.toString() || "0"}
              </span>
            </div>
          </div>
        </div>

        {/* Purchase Card */}
        <div className="rounded-2xl bg-white/[0.02] border border-white/[0.06] p-5">
          <h3 className="font-semibold mb-4">Purchase Credits</h3>
          
          <div className="space-y-4">
            <div>
              <Label htmlFor="creditsToBuy" className="text-sm text-muted-foreground">
                Number of Credits
              </Label>
              <Input
                id="creditsToBuy"
                type="number"
                min="1"
                value={creditsToBuy}
                onChange={(e) => setCreditsToBuy(e.target.value)}
                className="mt-2"
              />
            </div>

            <div className="rounded-xl bg-white/[0.02] p-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Price per credit</span>
                <span>{Number(creditPriceFormatted).toLocaleString()} FUT</span>
              </div>
              <div className="flex justify-between text-sm pt-2 border-t border-white/5">
                <span className="font-medium">Total</span>
                <span className="font-semibold text-primary">
                  {Number(formatEther(totalCostForCredits)).toLocaleString()} FUT
                </span>
              </div>
            </div>

            {!hasEnoughFut && (
              <div className="rounded-xl bg-destructive/10 border border-destructive/20 p-3 text-sm text-destructive">
                Insufficient FUT balance
              </div>
            )}

            {!hasEnoughAllowance ? (
              <Button
                onClick={handleApprove}
                disabled={isApproving || isConfirmingApprove}
                className="w-full"
                size="lg"
              >
                {isApproving || isConfirmingApprove ? "Approving..." : "Approve FUT"}
              </Button>
            ) : (
              <Button
                onClick={handleBuyCredits}
                disabled={isBuying || isConfirmingBuy || !hasEnoughFut}
                className="w-full"
                size="lg"
              >
                {isBuying || isConfirmingBuy ? "Buying..." : `Buy ${creditsToBuy || "1"} Credit${Number(creditsToBuy) !== 1 ? "s" : ""}`}
              </Button>
            )}

            {buySuccess && (
              <div className="rounded-xl bg-green-500/10 border border-green-500/20 p-3 text-sm text-green-400">
                Credits purchased successfully!
              </div>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="mt-6 flex gap-3">
          {userCredits !== undefined && userCredits > 0n && (
            <Button asChild className="flex-1">
              <Link href="/admin/markets/new">Create Market</Link>
            </Button>
          )}
          <Button variant="outline" asChild className="flex-1">
            <Link href="/markets">View Markets</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
