"use client";

import Link from "next/link";
import { useAuthModal } from "@/features/auth/auth-modal-provider";
import { LogoMark } from "./site-header";

export function SiteFooter() {
  const { openAuthModal } = useAuthModal();

  return (
    <footer className="mt-auto border-t border-border/60 bg-card/45">
      <div className="mx-auto w-full max-w-7xl px-4 py-10 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
          <div className="max-w-xl">
            <div className="mb-3 flex items-center gap-2.5">
              <LogoMark className="size-6" />
              <span className="font-display text-sm font-semibold">Book_Ticket_App</span>
            </div>
            <p className="text-[13px] leading-relaxed text-muted-foreground">
              Independent Indian Railways search, fare comparison, and same-train split-ticket
              planner. No payments are collected here, no fake PNRs are generated, and no IRCTC
              affiliation is claimed. Complete all actual bookings on the official IRCTC portal.
            </p>
          </div>

          <nav className="flex flex-col gap-2.5 text-[13px]" aria-label="Navigation">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Platform
            </p>
            <Link href="/trains" className="text-muted-foreground transition-colors hover:text-foreground">
              Search Trains &amp; Fares
            </Link>
            <Link href="/profile" className="text-muted-foreground transition-colors hover:text-foreground">
              Dashboard &amp; Saved Trips
            </Link>
            <Link href="/#how-it-works" className="text-muted-foreground transition-colors hover:text-foreground">
              How Split-Ticketing Works
            </Link>
            <Link href="/#faq" className="text-muted-foreground transition-colors hover:text-foreground">
              FAQ
            </Link>
          </nav>

          <nav className="flex flex-col gap-2.5 text-[13px]" aria-label="Booking">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Authorized Booking
            </p>
            <a
              href="https://www.irctc.co.in/nget/train-search"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-primary transition-colors hover:underline"
            >
              Book on Official IRCTC ↗
            </a>
            <button
              type="button"
              onClick={() => openAuthModal("login")}
              className="w-fit text-left text-muted-foreground transition-colors hover:text-foreground"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => openAuthModal("signup")}
              className="w-fit text-left text-muted-foreground transition-colors hover:text-foreground"
            >
              Create Account
            </button>
          </nav>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-4 text-[11px] text-muted-foreground">
          <span>No payments processed · No fake PNRs · Authorized booking via irctc.co.in only</span>
          <span className="font-mono">SEARCH · COMPARE · PLAN · BOOK ON IRCTC</span>
        </div>
      </div>
    </footer>
  );
}
