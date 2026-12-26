import { dayOffset } from "@/lib/format";
import type { FullQuota, FullTravelClass, TrainType } from "@/lib/rail-rules";
import type { Availability } from "@/lib/types";

/* ---------------------------------------------------------------------------
   Server-side live client for:
     - RailRadar (https://api.railradar.in/v1)   -> Authorization: Bearer rg_...
     - irctc.dev (https://api.irctc.dev)         -> x-api-key: re_live_...

   Keys are read strictly from process.env on the server (never sent to client).
   Supports comma-separated keys with automatic rotation/failover on 401/403/429.
--------------------------------------------------------------------------- */

const RAILRADAR_BASE = "https://api.railradar.in/v1";
const IRCTC_BASE = "https://api.irctc.dev/api/v1";

function getKeys(envName: string): string[] {
  let raw = process.env[envName] ?? "";
  // Tolerate the common lowercase-'l' typo (RAIlRADAR_API_KEY) if exact key is unset
  if (!raw && envName === "RAILRADAR_API_KEY") {
    raw = process.env.RAIlRADAR_API_KEY ?? "";
  }
  return raw
    .split(",")
    .map((k) => k.trim().replace(/^["']+|["']+$/g, ""))
    .filter(Boolean);
}

export function getConfiguredKeyCounts(): { irctc: number; railradar: number } {
  return {
    irctc: getKeys("IRCTC_API_KEY").length,
    railradar: getKeys("RAILRADAR_API_KEY").length,
  };
}

/* ---- Tiny in-memory TTL cache ------------------------------------------- */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();

function cacheGet<T>(key: string): T | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    cache.delete(key);
    return null;
  }
  return hit.value as T;
}

function cacheSet<T>(key: string, value: T, ttlMs: number): T {
  if (cache.size > 400) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
  return value;
}

/* ---- Key-rotating fetch helpers ----------------------------------------- */

async function fetchWithKeyRotation(
  url: string,
  keys: string[],
  headerBuilder: (key: string) => Record<string, string>,
  timeoutMs = 10_000
): Promise<{ ok: true; json: unknown } | { ok: false; status: number; message: string }> {
  if (keys.length === 0) {
    return { ok: false, status: 503, message: "No API keys configured." };
  }

  let lastStatus = 502;
  let lastMessage = "Upstream API unreachable.";

  for (const key of keys) {
    try {
      const res = await fetch(url, {
        method: "GET",
        cache: "no-store",
        signal: AbortSignal.timeout(timeoutMs),
        headers: {
          accept: "application/json",
          ...headerBuilder(key),
        },
      });
      if (res.ok) {
        const json = await res.json();
        return { ok: true, json };
      }
      lastStatus = res.status;
      const errText = await res.text().catch(() => "");
      lastMessage = errText.slice(0, 200) || `HTTP ${res.status}`;
      // Retry next key on auth / rate limit / transient upstream failures
      if (res.status === 401 || res.status === 403 || res.status === 429 || res.status >= 500) {
        continue;
      }
      return { ok: false, status: lastStatus, message: lastMessage };
    } catch (err) {
      lastMessage = err instanceof Error ? err.message : "Network timeout";
      continue;
    }
  }

  return { ok: false, status: lastStatus, message: lastMessage };
}

/* ---- Raw upstream types -------------------------------------------------- */

export interface RailRadarBetweenTrain {
  train: {
    number: string;
    name: string;
    type?: string;
    runDays?: string[];
  };
  from: {
    code: string;
    name: string;
    departure?: string;
    day?: number;
  };
  to: {
    code: string;
    name: string;
    arrival?: string;
    day?: number;
  };
  distance?: number;
  duration?: number;
  totalHaltsBetween?: number;
}

export interface RailRadarBetweenResponse {
  from: { code: string; name: string };
  to: { code: string; name: string };
  trains: RailRadarBetweenTrain[];
}

export interface RailRadarTrainDetail {
  train: {
    number: string;
    name: string;
    type?: string;
    source?: { code: string; name: string };
    destination?: { code: string; name: string };
    runDays?: string[];
    distance?: number;
    duration?: number;
    avgSpeed?: number;
    totalHalts?: number;
    coachPosition?: string;
    classes?: string[];
    availableClasses?: string[];
  };
  route: Array<{
    sequence: number;
    station: { code: string; name: string };
    isHalt?: boolean;
    platform?: string | null;
    arrival?: string | null;
    arrivalDay?: number;
    departure?: string | null;
    departureDay?: number;
    haltMinutes?: number;
    distance?: number;
  }>;
}

export interface IrctcFareItem {
  class: string;
  className?: string;
  totalFare: number;
  distanceKm?: number;
  applicableBerthTypes?: string[];
  breakup?: {
    baseFare?: number;
    reservationCharge?: number;
    superfastCharge?: number;
    gst?: number;
    cateringCharge?: number;
    dynamicFare?: number;
    tatkalCharge?: number;
  };
}

export interface IrctcFareResponse {
  trainNumber: string;
  trainName?: string;
  distanceKm?: number;
  quota?: string;
  fares: IrctcFareItem[];
  source?: string;
}

export interface IrctcAvailabilityDay {
  date: string; // YYYY-MM-DD
  status: string; // e.g. "AVAILABLE - 4", "RLWL 28/WL 21", "TRAIN DEPARTED"
  type: string; // "AVAILABLE" | "RAC" | "WAITLIST" | "NOT_AVAILABLE"
  currentBooking?: string; // "Y" | "N"
  reason?: string | null;
}

export interface IrctcAvailabilityResponse {
  trainNumber: string;
  class: string;
  quota: string;
  availability: IrctcAvailabilityDay[];
  bookingConfig?: {
    maxPassengers?: number;
    applicableBerthTypes?: string[];
  };
  syncedAt?: string;
}

export interface IrctcSearchTrain {
  trainNo: string;
  trainName: string;
  trainType?: string;
  fromStation: string;
  toStation: string;
  fromStationName?: string;
  toStationName?: string;
  trainSrc?: string;
  trainDstn?: string;
  departure: string;
  arrival: string;
  durationMin: number;
  runningDays?: string[];
  classes?: string[];
  distance?: string | number;
  halts?: number;
  fromStationDayOffset?: number;
  toStationDayOffset?: number;
}

export interface LiveStationResult {
  code: string;
  name: string;
  city?: string | null;
  popularity?: number;
}

/* ---- Parsers & normalizers ---------------------------------------------- */

const DAY_STR_TO_NUM: Record<string, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

export function parseRunDays(days?: string[]): number[] {
  if (!Array.isArray(days) || days.length === 0) return [0, 1, 2, 3, 4, 5, 6];
  const set = new Set<number>();
  for (const d of days) {
    const key = String(d).trim().toLowerCase().slice(0, 3);
    if (key in DAY_STR_TO_NUM) set.add(DAY_STR_TO_NUM[key]);
  }
  return set.size ? [...set].sort((a, b) => a - b) : [0, 1, 2, 3, 4, 5, 6];
}

export function normalizeTrainType(raw?: string): TrainType {
  const s = (raw ?? "").toUpperCase();
  if (s.includes("VANDE")) return "Vande Bharat";
  if (s.includes("RAJDHANI")) return "Rajdhani";
  if (s.includes("SHATABDI")) return "Shatabdi";
  if (s.includes("AMRIT")) return "Amrit Bharat";
  if (s.includes("INTERCITY")) return "Intercity";
  if (s.includes("AC")) return "AC Express";
  if (s.includes("SUPERFAST") || s.includes("SF")) return "SF Express";
  return "Mail/Express";
}

export function isValidClassCode(raw: string): raw is FullTravelClass {
  return ["2S", "SL", "3E", "3A", "2A", "1A", "CC", "EC"].includes(raw.toUpperCase());
}

export function parseIrctcAvailabilityStatus(item?: IrctcAvailabilityDay): {
  status: Availability;
  count?: number;
  rawStatus: string;
  currentBooking: boolean;
  reason?: string | null;
} {
  if (!item) {
    return { status: "REGRET", rawStatus: "Check Live", currentBooking: false };
  }
  const raw = (item.status ?? "").trim();
  const upper = raw.toUpperCase();
  const t = (item.type ?? "").toUpperCase();
  const currentBooking = item.currentBooking === "Y";

  const trailingNum = (() => {
    const m = upper.match(/(\d+)\s*$/);
    return m ? Number(m[1]) : undefined;
  })();

  if (t === "AVAILABLE" || upper.includes("AVAILABLE") || upper.includes("CURR_AVBL")) {
    return {
      status: "CNF",
      count: trailingNum,
      rawStatus: raw || "AVAILABLE",
      currentBooking,
      reason: item.reason,
    };
  }
  if (t === "RAC" || upper.startsWith("RAC")) {
    return {
      status: "RAC",
      count: trailingNum,
      rawStatus: raw || "RAC",
      currentBooking,
      reason: item.reason,
    };
  }
  if (t === "WAITLIST" || upper.includes("WL")) {
    return {
      status: "WL",
      count: trailingNum,
      rawStatus: raw || "WL",
      currentBooking,
      reason: item.reason,
    };
  }
  return {
    status: "REGRET",
    rawStatus: raw || "NOT AVAILABLE",
    currentBooking,
    reason: item.reason,
  };
}

export function parseTimeDayToMin(hm?: string | null, day?: number): number | null {
  if (!hm || !/^\d{1,2}:\d{2}$/.test(hm.trim())) return null;
  const [h, m] = hm.trim().split(":").map(Number);
  const d = Math.max(0, (day ?? 1) - 1);
  return d * 1440 + h * 60 + m;
}

export function computeDayOffsetFromPair(fromDay?: number, toDay?: number, depHM?: string, arrHM?: string): number {
  if (fromDay != null && toDay != null && toDay >= fromDay) {
    return toDay - fromDay;
  }
  if (depHM && arrHM && /^\d{2}:\d{2}$/.test(depHM) && /^\d{2}:\d{2}$/.test(arrHM)) {
    const [dh, dm] = depHM.split(":").map(Number);
    const [ah, am] = arrHM.split(":").map(Number);
    return ah * 60 + am < dh * 60 + dm ? 1 : 0;
  }
  return 0;
}

export function hasLiveApiKeys(): boolean {
  return getKeys("RAILRADAR_API_KEY").length > 0 || getKeys("IRCTC_API_KEY").length > 0;
}

/* ---- RailRadar Calls ---------------------------------------------------- */

export async function railRadarBetween(
  from: string,
  to: string
): Promise<RailRadarBetweenResponse | null> {
  const key = `rr:between:${from}:${to}`;
  const cached = cacheGet<RailRadarBetweenResponse>(key);
  if (cached) return cached;

  const res = await fetchWithKeyRotation(
    `${RAILRADAR_BASE}/trains/between/${encodeURIComponent(from)}/${encodeURIComponent(to)}`,
    getKeys("RAILRADAR_API_KEY"),
    (k) => ({ Authorization: `Bearer ${k}` }),
    10_000
  );
  if (!res.ok) return null;
  const data = (res.json as { success?: boolean; data?: RailRadarBetweenResponse })?.data;
  if (!data || !Array.isArray(data.trains)) return null;
  return cacheSet(key, data, 15 * 60 * 1000); // 15 min
}

export async function railRadarSchedule(trainNo: string): Promise<RailRadarTrainDetail | null> {
  const key = `rr:train:${trainNo}`;
  const cached = cacheGet<RailRadarTrainDetail>(key);
  if (cached) return cached;

  const res = await fetchWithKeyRotation(
    `${RAILRADAR_BASE}/trains/${encodeURIComponent(trainNo)}?haltsOnly=true`,
    getKeys("RAILRADAR_API_KEY"),
    (k) => ({ Authorization: `Bearer ${k}` }),
    10_000
  );
  if (!res.ok) return null;
  const data = (res.json as { success?: boolean; data?: RailRadarTrainDetail })?.data;
  if (!data?.train || !Array.isArray(data.route)) return null;
  return cacheSet(key, data, 6 * 60 * 60 * 1000); // 6 hr
}

export async function railRadarSearchStations(query: string): Promise<LiveStationResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const key = `rr:stations:${q.toLowerCase()}`;
  const cached = cacheGet<LiveStationResult[]>(key);
  if (cached) return cached;

  const res = await fetchWithKeyRotation(
    `${RAILRADAR_BASE}/stations/search?q=${encodeURIComponent(q)}`,
    getKeys("RAILRADAR_API_KEY"),
    (k) => ({ Authorization: `Bearer ${k}` }),
    6_000
  );
  if (!res.ok) return [];
  const data = (res.json as { success?: boolean; data?: LiveStationResult[] })?.data;
  if (!Array.isArray(data)) return [];
  return cacheSet(key, data.slice(0, 15), 24 * 60 * 60 * 1000); // 24 hr
}

/* ---- irctc.dev Calls ---------------------------------------------------- */

export async function irctcSearchTrains(
  from: string,
  to: string,
  date: string
): Promise<IrctcSearchTrain[] | null> {
  const key = `ir:search:${from}:${to}:${date}`;
  const cached = cacheGet<IrctcSearchTrain[]>(key);
  if (cached) return cached;

  const res = await fetchWithKeyRotation(
    `${IRCTC_BASE}/trains/search?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&date=${encodeURIComponent(date)}`,
    getKeys("IRCTC_API_KEY"),
    (k) => ({ "x-api-key": k }),
    12_000
  );
  if (!res.ok) return null;
  const data = (res.json as { success?: boolean; data?: IrctcSearchTrain[] })?.data;
  if (!Array.isArray(data)) return null;
  return cacheSet(key, data, 15 * 60 * 1000);
}

export async function irctcFares(
  trainNo: string,
  from: string,
  to: string,
  quota: FullQuota
): Promise<IrctcFareResponse | null> {
  // irctc.dev /fare supports GN/TQ/LD/SS/PT (fallback to GN if upstream rejects a quota)
  const qCode = quota === "PT" ? "TQ" : quota;
  const key = `ir:fare:${trainNo}:${from}:${to}:${qCode}`;
  const cached = cacheGet<IrctcFareResponse>(key);
  if (cached) return cached;

  const res = await fetchWithKeyRotation(
    `${IRCTC_BASE}/trains/${encodeURIComponent(trainNo)}/fare?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&quota=${encodeURIComponent(qCode)}`,
    getKeys("IRCTC_API_KEY"),
    (k) => ({ "x-api-key": k }),
    8_000
  );
  if (!res.ok) return null;
  const json = res.json as IrctcFareResponse & { success?: boolean };
  if (!json?.success || !Array.isArray(json.fares)) return null;
  return cacheSet(key, json, 12 * 60 * 60 * 1000); // 12 hr
}

export async function irctcAvailability(
  trainNo: string,
  from: string,
  to: string,
  date: string,
  travelClass: FullTravelClass,
  quota: FullQuota
): Promise<IrctcAvailabilityResponse | null> {
  const qCode = quota === "PT" ? "TQ" : quota;
  const key = `ir:avail:${trainNo}:${from}:${to}:${date}:${travelClass}:${qCode}`;
  const cached = cacheGet<IrctcAvailabilityResponse>(key);
  if (cached) return cached;

  const res = await fetchWithKeyRotation(
    `${IRCTC_BASE}/trains/${encodeURIComponent(trainNo)}/availability?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&date=${encodeURIComponent(date)}&class=${encodeURIComponent(travelClass)}&quota=${encodeURIComponent(qCode)}`,
    getKeys("IRCTC_API_KEY"),
    (k) => ({ "x-api-key": k }),
    8_000
  );
  if (!res.ok) return null;
  const json = res.json as IrctcAvailabilityResponse & { success?: boolean };
  if (!json?.success || !Array.isArray(json.availability)) return null;
  return cacheSet(key, json, 10 * 60 * 1000); // 10 min (protects 10 req/min free tier)
}

export { dayOffset };
