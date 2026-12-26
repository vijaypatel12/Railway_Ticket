"use client";

import { Check, Clock3, OctagonX, Ticket } from "lucide-react";
import { cn } from "@/lib/utils";
import { availabilityLabel } from "@/lib/format";
import type { Availability } from "@/lib/types";

const VARIANTS: Record<
  Availability,
  { icon: typeof Check; cls: string; iconCls: string; sr: string }
> = {
  CNF: {
    icon: Check,
    cls: "bg-success/12 text-success border-success/30",
    iconCls: "text-success",
    sr: "Confirmed",
  },
  RAC: {
    icon: Ticket,
    cls: "bg-warning/12 text-warning border-warning/30",
    iconCls: "text-warning",
    sr: "Reservation against cancellation",
  },
  WL: {
    icon: Clock3,
    cls: "bg-danger/10 text-danger border-danger/25",
    iconCls: "text-danger",
    sr: "Waitlisted",
  },
  REGRET: {
    icon: OctagonX,
    cls: "bg-danger/10 text-danger border-danger/25",
    iconCls: "text-danger",
    sr: "Regret — booking closed",
  },
};

export function StatusBadge({
  status,
  count,
  size = "md",
  className,
}: {
  status: Availability;
  count?: number;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const v = VARIANTS[status];
  const Icon = v.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-semibold tracking-wide",
        v.cls,
        size === "sm" && "px-2 py-0.5 text-[11px]",
        size === "md" && "px-2.5 py-1 text-xs",
        size === "lg" && "px-3 py-1.5 text-sm",
        className
      )}
    >
      <Icon className={cn(size === "lg" ? "size-4" : "size-3.5", v.iconCls)} aria-hidden="true" strokeWidth={2.5} />
      <span className="font-mono uppercase">{availabilityLabel(status, count)}</span>
      <span className="sr-only">{v.sr}</span>
    </span>
  );
}
