"use client";

import { motion } from "framer-motion";
import { ArrowRight, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { availabilityLabel, directDurationMin, fmtDuration, fmtRupees, fmtTimeWithDay, quotaLabel } from "@/lib/format";
import { StatusBadge } from "./status-badge";
import type { DirectOption, SearchParams } from "@/lib/types";

export function DirectCard({
  direct,
  params,
  delay = 0,
  available,
}: {
  direct: DirectOption;
  params: SearchParams;
  delay?: number;
  available: boolean;
}) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 220, damping: 26, delay }}
      className={cn(
        "rounded-[22px] border bg-card/80 p-4 shadow-lift backdrop-blur-xl sm:p-5",
        available ? "border-success/45 glow-success" : "border-border/70"
      )}
      aria-label="Direct option"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          Direct · one ticket
        </span>
        <StatusBadge status={direct.status} count={direct.count} size="lg" />
      </div>

      <div className="mt-3 flex items-baseline gap-2">
        <h3 className="font-display text-[17px] font-semibold tracking-tight">{direct.trainName}</h3>
        <span className="font-mono text-sm text-muted-foreground">{direct.trainNo}</span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[13px] font-medium">
        <span>{params.from}</span>
        <span className="text-foreground">
          {fmtTimeWithDay(direct.departTime, direct.departDayOffset)}
        </span>
        <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
        <span>{params.to}</span>
        <span className="text-foreground">
          {fmtTimeWithDay(direct.arriveTime, direct.arriveDayOffset)}
        </span>
        <span className="ml-auto rounded-md bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
          {fmtDuration(directDurationMin(direct))}
        </span>
      </div>

      <div className="mt-4 flex items-end justify-between gap-3 border-t border-border/60 pt-3.5">
        <div>
          <p className="font-mono text-lg font-semibold">{fmtRupees(direct.fare)}</p>
          <p className="text-[11px] text-muted-foreground">fare · {params.class} · {quotaLabel(params.quota).short}</p>
        </div>
        <p
          className={cn(
            "flex max-w-[220px] items-start gap-1.5 text-right text-[11.5px] leading-snug",
            available ? "text-success" : "text-muted-foreground"
          )}
        >
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {available
            ? "Confirmed berths on the direct ticket — book this, no split needed."
            : direct.status === "REGRET"
              ? "Regret — booking closed on the direct quota."
              : `${availabilityLabel(direct.status, direct.count)} — unlikely to confirm by departure.`}
        </p>
      </div>
    </motion.article>
  );
}
