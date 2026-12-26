"use client";

import { LogoMark } from "./site-header";

export function SiteFooter({ onRunScenario }: { onRunScenario?: (scenario: "slow" | "error" | "ratelimit") => void }) {
  return (
    <footer className="mt-auto border-t border-border/60 bg-card/40">
      <div className="mx-auto w-full max-w-6xl px-4 py-10 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:px-6">
        <div className="grid gap-8 md:grid-cols-[1.2fr_1fr]">
          <div className="max-w-xl">
            <div className="mb-3 flex items-center gap-2.5">
              <LogoMark className="size-6" />
              <span className="font-display text-sm font-semibold">Book_Ticket_App</span>
            </div>
            <p className="text-[13px] leading-relaxed text-muted-foreground">
              Book_Ticket_App is an independent AI route-optimisation platform. This build runs on
              sandbox/mock or licensed read-only data; no live IRCTC inventory is transacted, and no
              IRCTC affiliation is claimed.
            </p>
          </div>
          <nav className="flex flex-col gap-3 text-[13px]" aria-label="Footer">
            <a href="#how-it-works" className="text-muted-foreground transition-colors hover:text-foreground">
              How the agent thinks
            </a>
            <a
              href="https://www.irctc.co.in/nget/train-search"
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              Continue on IRCTC (external)
            </a>
            {onRunScenario && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-muted-foreground">
                <span className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground/80">Demo scenarios</span>
                <button type="button" onClick={() => onRunScenario("slow")} className="transition-colors hover:text-foreground hover:underline underline-offset-2">
                  Slow stream
                </button>
                <button type="button" onClick={() => onRunScenario("error")} className="transition-colors hover:text-foreground hover:underline underline-offset-2">
                  API error
                </button>
                <button type="button" onClick={() => onRunScenario("ratelimit")} className="transition-colors hover:text-foreground hover:underline underline-offset-2">
                  Rate limit
                </button>
              </div>
            )}
          </nav>
        </div>
        <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-4 text-[11px] text-muted-foreground">
          <span>Sandbox build · simulated availability · no payments, no PNR, no bookings</span>
          <span className="font-mono">SEARCH · COMPARE · BOOK ON IRCTC</span>
        </div>
      </div>
    </footer>
  );
}
