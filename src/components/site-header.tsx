"use client";

import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { motion } from "framer-motion";
import { USE_MOCK } from "@/lib/api/client";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
      <path
        d="M5 24 C 10 10, 20 10, 27 20"
        className="stroke-success"
        strokeWidth="2.4"
        strokeLinecap="round"
        pathLength={1}
        strokeDasharray="0.55 0.45"
      />
      <circle cx="5" cy="24" r="3.2" className="fill-ink dark:fill-foreground" />
      <circle cx="27" cy="20" r="3.2" className="fill-success" />
      <circle cx="15.5" cy="13.2" r="2.6" className="fill-warning" />
    </svg>
  );
}

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      className="grid size-9 place-items-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-foreground hover:border-foreground/25"
      aria-label="Toggle dark mode"
    >
      <Sun className="hidden size-4 dark:block" aria-hidden="true" />
      <Moon className="size-4 dark:hidden" aria-hidden="true" />
    </button>
  );
}

export function SimulatedDataBadge() {
  if (!USE_MOCK) return null;
  return (
    <span
      className="inline-flex items-center gap-2 rounded-full border border-warning/35 bg-warning/10 px-3 py-1 text-[11px] font-semibold tracking-wide text-warning"
      title="The mock layer is active — all availability data is simulated. No live IRCTC inventory is read."
    >
      <span className="dot-breathe inline-block size-1.5 rounded-full bg-warning" aria-hidden="true" />
      Simulated data
    </span>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/75 backdrop-blur-xl">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <a href="#top" className="flex items-center gap-2.5" aria-label="Book_Ticket_App home">
          <LogoMark className="size-7" />
          <span className="font-display text-[15px] font-semibold tracking-tight">
            Book_Ticket_App
          </span>
        </a>
        <div className="flex items-center gap-2.5">
          <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
            <SimulatedDataBadge />
          </motion.div>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
