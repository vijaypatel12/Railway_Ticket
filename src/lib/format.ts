import type { Availability, DirectOption, Leg, Quota, SearchParams, SplitOption } from "./types";

/* Shared availability ranking (lower = better). */
export const AVAILABILITY_RANK: Record<Availability, number> = {
  CNF: 0,
  RAC: 1,
  WL: 2,
  REGRET: 3,
};

/* Time / duration helpers. Times are "HH:MM" plus a day offset (0 = same day). */

export function parseHM(hm: string): number {
  const [h, m] = hm.split(":").map(Number);
  return h * 60 + m;
}

export function absMinutes(time: string, dayOffset: number): number {
  return parseHM(time) + dayOffset * 1440;
}

export function toHM(minutes: number): string {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

export function dayOffset(minutes: number): number {
  return Math.floor(minutes / 1440);
}

export function dayLabel(offset: number): string {
  return offset > 0 ? `+${offset}` : "";
}

export function fmtDuration(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

export function legDurationMin(leg: Leg): number {
  return absMinutes(leg.arriveTime, leg.arriveDayOffset) - absMinutes(leg.departTime, leg.departDayOffset);
}

export function directDurationMin(direct: DirectOption): number {
  return absMinutes(direct.arriveTime, direct.arriveDayOffset) - absMinutes(direct.departTime, direct.departDayOffset);
}

export function splitDurationMin(split: SplitOption): number {
  const [l1, l2] = split.legs;
  return absMinutes(l2.arriveTime, l2.arriveDayOffset) - absMinutes(l1.departTime, l1.departDayOffset);
}

export function fmtTimeWithDay(time: string, dayOffset: number): string {
  const d = dayLabel(dayOffset);
  return d ? `${time} +${dayOffset}` : time;
}

export function fmtDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, (m ?? 1) - 1, d ?? 1);
  return dt.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}

export function fmtRupees(n: number): string {
  return `\u20B9${Math.round(n).toLocaleString("en-IN")}`;
}

export function availabilityLabel(status: string, count?: number): string {
  switch (status) {
    case "CNF":
      return "CNF";
    case "RAC":
      return count != null ? `RAC ${count}` : "RAC";
    case "WL":
      return count != null ? `WL ${count}` : "WL";
    case "REGRET":
      return "REGRET";
    default:
      return status;
  }
}

export const CLASS_LABELS: Record<string, { short: string; long: string }> = {
  SL: { short: "SL", long: "Sleeper" },
  "3A": { short: "3A", long: "AC 3-tier" },
  "2A": { short: "2A", long: "AC 2-tier" },
  "1A": { short: "1A", long: "First AC" },
};

export const QUOTA_LABELS: Record<Quota, { short: string; long: string }> = {
  GN: { short: "GN", long: "General" },
  LD: { short: "LD", long: "Ladies" },
  TQ: { short: "TQ", long: "Tatkal" },
};

export function quotaLabel(q?: Quota): { short: string; long: string } {
  return QUOTA_LABELS[q ?? "GN"];
}

/* ---- User display helpers ------------------------------------------------ */

export function getFirstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] || fullName.trim();
}

export function getInitials(fullName: string): string {
  return fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

/* ---- Copy / share text --------------------------------------------------- */

export function buildJourneyText(split: SplitOption, direct: DirectOption, params: SearchParams): string {
  const [l1, l2] = split.legs;
  const cls = CLASS_LABELS[params.class]?.short ?? params.class;
  const qta = quotaLabel(params.quota);
  const halt = split.junction.haltMin;
  return [
    "Book_Ticket_App — split journey (same train, 0 train changes)",
    `Train ${split.trainNo} ${split.trainName} · ${cls} · ${qta.long} quota (${qta.short}) · ${fmtDate(params.date)}`,
    "",
    `Leg 1: ${l1.from} ${fmtTimeWithDay(l1.departTime, l1.departDayOffset)} → ${l1.to} ${fmtTimeWithDay(l1.arriveTime, l1.arriveDayOffset)} · ${availabilityLabel(l1.status, l1.count)} · ${fmtRupees(l1.fare)}`,
    `Switch berth at ${split.junction.name} (${split.junction.code}) — ${halt} min halt, stay on the same train`,
    `Leg 2: ${l2.from} ${fmtTimeWithDay(l2.departTime, l2.departDayOffset)} → ${l2.to} ${fmtTimeWithDay(l2.arriveTime, l2.arriveDayOffset)} · ${availabilityLabel(l2.status, l2.count)} · ${fmtRupees(l2.fare)}`,
    "",
    `Total fare ${fmtRupees(split.totalFare)} · total duration ${fmtDuration(splitDurationMin(split))}`,
    `Direct ${direct.trainNo} on the same run: ${availabilityLabel(direct.status, direct.count)}`,
    "",
    "Availability can change before you book — re-check on IRCTC. Book each leg as a separate ticket on irctc.co.in.",
  ].join("\n");
}

/* ---- Station misc -------------------------------------------------------- */

export function stationLabel(code: string, name?: string): string {
  return name ? `${name} (${code})` : code;
}

export function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, (m ?? 1) - 1, d ?? 1);
  dt.setDate(dt.getDate() + days);
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${dt.getFullYear()}-${mm}-${dd}`;
}

export function todayISO(): string {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${mm}-${dd}`;
}

export function tomorrowISO(): string {
  return addDaysISO(todayISO(), 1);
}
