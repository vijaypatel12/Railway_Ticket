"use client";

import { useEffect, useState } from "react";

/**
 * Shared live elapsed-time hook (ms) used by the search placeholder and the
 * agent trace card so timer logic lives in one place.
 */
export function useElapsedMs(startedAt: number | null, running: boolean, finalMs?: number): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 120);
    return () => clearInterval(id);
  }, [running]);

  if (startedAt == null) return 0;
  if (running) return Math.max(0, now - startedAt);
  return finalMs ?? Math.max(0, now - startedAt);
}
