import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { HyperspaceBackground } from "@/components/HyperspaceBackground";

export default function LandingPage() {
  return (
    <main className="relative min-h-screen">
      <HyperspaceBackground />

      <AppHeader />

      {/* Hero */}
      <section className="flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center px-6 pt-12 pb-24 text-center">
        <p className="text-sm font-medium text-muted-foreground tracking-wide">
          Corporate Prediction Markets
        </p>
        
        <h1 className="mt-6 max-w-3xl text-5xl font-bold tracking-tight sm:text-6xl md:text-7xl">
          <span className="text-gradient">The truth</span> your meetings{" "}
          <br className="hidden sm:block" />
          won&apos;t tell you.
        </h1>
        
        <p className="mx-auto mt-6 max-w-xl text-lg text-muted-foreground leading-relaxed">
          Aggregate your team&apos;s real beliefs on strategy, revenue, and risk—anonymously.
          See what people actually think.
        </p>

        {/* CTAs */}
        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <Button asChild size="lg">
            <Link href="/markets">View Markets</Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/admin/markets/new">Create Market</Link>
          </Button>
        </div>
      </section>

      {/* Features */}
      <section className="border-t border-white/5 px-6 py-24">
        <div className="mx-auto max-w-5xl">
          <h2 className="text-center text-3xl font-bold tracking-tight sm:text-4xl">
            Built for real insights
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-center text-muted-foreground">
            Prediction markets reveal hidden knowledge in your organization.
          </p>
          
          <div className="mt-16 grid gap-6 sm:grid-cols-3">
            <div className="rounded-2xl bg-white/[0.02] border border-white/[0.06] p-6">
              <h3 className="text-lg font-semibold">Anonymous</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                No names, no politics. Just honest probability estimates from your team.
              </p>
            </div>
            
            <div className="rounded-2xl bg-white/[0.02] border border-white/[0.06] p-6">
              <h3 className="text-lg font-semibold">LMSR Scoring</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Mathematically sound market making with proper incentive alignment.
              </p>
            </div>
            
            <div className="rounded-2xl bg-white/[0.02] border border-white/[0.06] p-6">
              <h3 className="text-lg font-semibold">On-Chain</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Transparent and verifiable. Every trade is recorded on Base.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="px-6 py-24 text-center">
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Ready to get started?
        </h2>
        <p className="mx-auto mt-4 max-w-md text-muted-foreground">
          Create your first prediction market in minutes.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button asChild size="lg">
            <Link href="/markets">Browse Markets</Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/admin/credits">Buy Credits</Link>
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/5 px-6 py-8">
        <div className="mx-auto flex max-w-5xl items-center justify-between text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">Futurum</span>
          <nav className="flex gap-6">
            <Link href="/markets" className="hover:text-foreground transition-colors">
              Markets
            </Link>
            <Link href="/admin/markets/new" className="hover:text-foreground transition-colors">
              Create
            </Link>
          </nav>
        </div>
      </footer>
    </main>
  );
}
