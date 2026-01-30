"use client";

import Link from "next/link";
import { ConnectWallet } from "./ConnectWallet";

export function AppHeader() {
  return (
    <header className="sticky top-0 z-50 bg-background/80 backdrop-blur-xl">
      <div className="relative flex h-16 items-center justify-between px-4 md:px-6">
        {/* Left: Logo */}
        <Link
          href="/"
          className="text-xl font-bold tracking-tight text-foreground hover:opacity-80 transition-opacity"
        >
          Futurum
        </Link>

        {/* Center: Navigation */}
        <nav className="absolute left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-2xl bg-white/5 p-1">
          <Link
            href="/markets"
            className="rounded-xl px-4 py-2 text-sm font-medium text-muted-foreground transition-all hover:bg-white/10 hover:text-foreground"
          >
            Markets
          </Link>
          <Link
            href="/admin/credits"
            className="rounded-xl px-4 py-2 text-sm font-medium text-muted-foreground transition-all hover:bg-white/10 hover:text-foreground"
          >
            Credits
          </Link>
          <Link
            href="/admin/markets/new"
            className="rounded-xl px-4 py-2 text-sm font-medium text-muted-foreground transition-all hover:bg-white/10 hover:text-foreground"
          >
            Create
          </Link>
        </nav>

        {/* Right: Connect Wallet */}
        <ConnectWallet />
      </div>
    </header>
  );
}
