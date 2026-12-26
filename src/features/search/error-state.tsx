"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { RotateCcw, ShieldAlert, TriangleAlert, Unplug } from "lucide-react";
import type { SearchApiError } from "@/lib/types";

function useCountdown(ms: number | undefined, onDone: () => void) {
  const [remaining, setRemaining] = useState(() => (ms ? Math.ceil(ms / 1000) : 0));

  useEffect(() => {
    if (!ms) return;
    const id = setInterval(() => {
      setRemaining((r) => Math.max(0, r - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [ms]);

  useEffect(() => {
    if (ms && remaining === 0) onDone();
  }, [remaining, ms, onDone]);

  return remaining;
}

const TITLES: Record<string, { title: string; icon: typeof TriangleAlert }> = {
  RATE_LIMITED: { title: "Let the agent catch its breath", icon: ShieldAlert },
  UPSTREAM_TIMEOUT: { title: "The agent hit a dead end", icon: Unplug },
  CONNECTION_LOST: { title: "The live stream dropped", icon: Unplug },
  NO_COVERAGE: { title: "This pair isn\u2019t in the sandbox yet", icon: TriangleAlert },
  TRAIN_NOT_SERVED: { title: "That train doesn\u2019t serve this pair", icon: TriangleAlert },
};

export function ErrorState({
  error,
  onRetry,
}: {
  error: SearchApiError;
  onRetry: () => void;
}) {
  const meta = TITLES[error.code] ?? { title: "Something went sideways", icon: TriangleAlert };
  const Icon = meta.icon;
  const seconds = useCountdown(error.retryAfterMs, onRetry);
  const waiting = !!error.retryAfterMs && seconds > 0;

  return (
    <motion.section
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 220, damping: 26 }}
      role="alert"
      aria-label="Search error"
      className="mx-auto w-full max-w-xl rounded-[22px] border border-danger/30 bg-card/85 p-6 text-center shadow-lift backdrop-blur-xl sm:p-8"
    >
      <span className="mx-auto grid size-12 place-items-center rounded-full border border-danger/30 bg-danger/10 text-danger">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <h3 className="mt-4 font-display text-lg font-semibold tracking-tight">{meta.title}</h3>
      <p className="mx-auto mt-2 max-w-md text-[13.5px] leading-relaxed text-muted-foreground">
        {error.message}
      </p>
      <p className="mt-1 font-mono text-[11px] text-muted-foreground/70">error code: {error.code}</p>

      <div className="mt-5">
        {waiting ? (
          <div className="inline-flex items-center gap-2.5 rounded-full border border-border bg-secondary/50 px-4 py-2.5">
            <span className="relative grid size-5 place-items-center" aria-hidden="true">
              <span className="absolute inset-0 rounded-full border-2 border-muted-foreground/25" />
              <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-primary" />
            </span>
            <span className="text-[13px] font-medium text-muted-foreground">
              Auto-retry in <span className="font-mono font-semibold text-foreground">{seconds}s</span>
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-[14px] font-semibold text-primary-foreground shadow-[0_10px_24px_-10px_var(--primary)] transition-[filter] hover:brightness-110"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            Try the search again
          </button>
        )}
      </div>

      <p className="mt-4 text-[11px] text-muted-foreground/70">
        Nothing was booked or held — searches are read-only.
      </p>
    </motion.section>
  );
}
