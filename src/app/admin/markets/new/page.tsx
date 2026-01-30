"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAccount } from "wagmi";
import { parseEther } from "viem";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  useUserCredits,
  useRedeemCredit,
} from "@/lib/contracts";

export default function NewMarketPage() {
  const router = useRouter();
  const { address, isConnected } = useAccount();

  // Contract reads
  const { data: userCredits, isLoading: isLoadingCredits } = useUserCredits();

  // Contract writes
  const { redeemCredit, isPending: isCreating, isConfirming: isConfirmingCreate, isSuccess: createSuccess, hash: createHash } = useRedeemCredit();

  // Form state
  const [question, setQuestion] = useState("");
  const [outcomeYes, setOutcomeYes] = useState("Yes");
  const [outcomeNo, setOutcomeNo] = useState("No");
  const [initialCredits, setInitialCredits] = useState("1000");
  const [endDate, setEndDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() + 30);
    return date.toISOString().slice(0, 16);
  });
  const [error, setError] = useState("");

  // Redirect after successful creation
  useEffect(() => {
    if (createSuccess && createHash) {
      router.push("/markets");
    }
  }, [createSuccess, createHash, router]);

  // Computed values
  const hasCredits = userCredits && userCredits > 0n;
  // Liquidity = planned credits / 10. This means spending ALL credits moves price from 50% to ~100%
  const liquidityParameter = parseEther(String(Math.max(Number(initialCredits) / 10, 10)));

  const handleCreateMarket = () => {
    setError("");
    if (!question.trim()) {
      setError("Question is required.");
      return;
    }
    if (!address) {
      setError("Please connect your wallet.");
      return;
    }
    
    const endTimestamp = Math.floor(new Date(endDate).getTime() / 1000);
    if (endTimestamp <= Math.floor(Date.now() / 1000)) {
      setError("End date must be in the future.");
      return;
    }

    const outcomes = [outcomeYes.trim() || "Yes", outcomeNo.trim() || "No"];
    redeemCredit(question.trim(), outcomes, liquidityParameter, BigInt(endTimestamp), address);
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
              Connect your wallet to create a market.
            </p>
          </div>
        </div>
      </main>
    );
  }

  if (isLoadingCredits) {
    return (
      <main className="min-h-screen bg-background">
        <div
          className="pointer-events-none fixed inset-0 -z-10"
          style={{ background: "radial-gradient(ellipse 80% 50% at 50% -20%, rgba(0, 200, 200, 0.1), transparent)" }}
        />
        <AppHeader />
        <div className="mx-auto max-w-lg px-4 py-16">
          <div className="rounded-2xl bg-white/[0.02] border border-white/[0.06] p-8 text-center">
            <h2 className="text-xl font-semibold">Loading...</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Checking your credit balance...
            </p>
          </div>
        </div>
      </main>
    );
  }

  if (!hasCredits) {
    return (
      <main className="min-h-screen bg-background">
        <div
          className="pointer-events-none fixed inset-0 -z-10"
          style={{ background: "radial-gradient(ellipse 80% 50% at 50% -20%, rgba(0, 200, 200, 0.1), transparent)" }}
        />
        <AppHeader />
        <div className="mx-auto max-w-lg px-4 py-16">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold tracking-tight">Create Market</h1>
          </div>

          <div className="rounded-2xl bg-white/[0.02] border border-white/[0.06] p-6">
            <h3 className="font-semibold mb-2">Credits Required</h3>
            <p className="text-sm text-muted-foreground mb-4">
              You need at least 1 market credit to create a prediction market.
            </p>
            <div className="flex gap-3">
              <Button asChild>
                <Link href="/admin/credits">Buy Credits</Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/markets">View Markets</Link>
              </Button>
            </div>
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
          <h1 className="text-3xl font-bold tracking-tight">Create Market</h1>
          <p className="mt-2 text-muted-foreground">
            Deploy a new prediction market on-chain.
          </p>
        </div>

        {/* Credits Badge */}
        <div className="mb-6 flex justify-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-sm">
            <span className="text-muted-foreground">Credits:</span>
            <span className="font-semibold text-primary">{userCredits?.toString()}</span>
          </div>
        </div>

        {/* Form */}
        <div className="rounded-2xl bg-white/[0.02] border border-white/[0.06] p-6">
          <form onSubmit={(e) => { e.preventDefault(); handleCreateMarket(); }} className="space-y-5">
            {error && (
              <div className="rounded-xl bg-destructive/10 border border-destructive/20 p-3 text-sm text-destructive">
                {error}
              </div>
            )}

            <div>
              <Label htmlFor="question" className="text-sm text-muted-foreground">
                Question
              </Label>
              <Input
                id="question"
                placeholder="Will the new product launch exceed Q3 targets?"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                required
                className="mt-2"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="outcomeYes" className="text-sm text-muted-foreground">
                  Outcome A
                </Label>
                <Input
                  id="outcomeYes"
                  placeholder="Yes"
                  value={outcomeYes}
                  onChange={(e) => setOutcomeYes(e.target.value)}
                  className="mt-2"
                />
              </div>
              <div>
                <Label htmlFor="outcomeNo" className="text-sm text-muted-foreground">
                  Outcome B
                </Label>
                <Input
                  id="outcomeNo"
                  placeholder="No"
                  value={outcomeNo}
                  onChange={(e) => setOutcomeNo(e.target.value)}
                  className="mt-2"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="endDate" className="text-sm text-muted-foreground">
                End Date
              </Label>
              <Input
                id="endDate"
                type="datetime-local"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                min={new Date().toISOString().slice(0, 16)}
                required
                className="mt-2"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Trading closes at this time.
              </p>
            </div>

            <div>
              <Label htmlFor="initialCredits" className="text-sm text-muted-foreground">
                Planned Employee Credits
              </Label>
              <Input
                id="initialCredits"
                type="number"
                min="100"
                placeholder="1000"
                value={initialCredits}
                onChange={(e) => setInitialCredits(e.target.value)}
                className="mt-2"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Sets initial market liquidity.
              </p>
            </div>

            <div className="pt-4 flex gap-3">
              <Button
                type="submit"
                disabled={isCreating || isConfirmingCreate}
                className="flex-1"
                size="lg"
              >
                {isCreating || isConfirmingCreate ? "Creating..." : "Create Market"}
              </Button>
              <Button type="button" variant="outline" asChild size="lg">
                <Link href="/markets">Cancel</Link>
              </Button>
            </div>
          </form>
        </div>

        <div className="mt-6 text-center">
          <Link href="/admin/credits" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
            Need more credits?
          </Link>
        </div>
      </div>
    </main>
  );
}
