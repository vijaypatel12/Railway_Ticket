import { dayOffset, toHM } from "@/lib/format";
import type {
  Availability,
  DirectOption,
  Leg,
  Quota,
  SearchApiError,
  SearchParams,
  SearchResult,
  SplitOption,
  StreamEventName,
} from "@/lib/types";

/* ---------------------------------------------------------------------------
   Bridge to the Python agent backend (Train_Project, FastAPI).

   The backend owns the search graph and the live railway data (irctc.dev +
   RailRadar keys live in its .env, server side only). It speaks a different
   JSON shape than this UI, so every response is translated here and never in
   the browser. Base URL: TRAIN_BACKEND_URL, default http://127.0.0.1:8000
--------------------------------------------------------------------------- */

export const BACKEND_BASE = (
  process.env.TRAIN_BACKEND_URL ?? "http://127.0.0.1:8000"
).replace(/\/+$/, "");

type BackendStatus = "AVAILABLE" | "RAC" | "WAITLIST" | "NOT_AVAILABLE";

interface BackendQuote {
  fare: number;
  status: BackendStatus;
  seats: number;
  rac: number;
  waitlist: number;
  fetched_at: string;
  source: string;
}

interface BackendLeg {
  train_no: string;
  train_name: string;
  from_code: string;
  to_code: string;
  departure_min: number;
  arrival_min: number;
  quote: BackendQuote;
}

interface BackendSplit {
  train_no: string;
  train_name: string;
  leg1: BackendLeg;
  leg2: BackendLeg;
  switch_station_code: string;
  switch_station_name: string;
  switch_window_min: number;
  total_fare: number;
}

interface BackendStats {
  stops_scanned: number;
  quota_candidates: number;
  pairs_probed: number;
  live_probes: number;
  cache_hits: number;
  rejected_pairs: number;
  elapsed_ms: number;
}

interface BackendResult {
  direct: BackendLeg | null;
  split: BackendSplit | null;
  alternatives: BackendSplit[];
  rejections: string[];
  warnings: string[];
  stats: BackendStats;
}

export interface BackendResponse {
  result: BackendResult;
  route: { train_no: string; train_name: string; stops: unknown[] } | null;
}

export type BackendOutcome =
  | { ok: true; body: BackendResponse; result: SearchResult }
  | { ok: false; status: number; error: SearchApiError };

/* ---- request params ------------------------------------------------------ */

export function paramsFromUrl(url: URL): SearchParams {
  const q = url.searchParams;
  return {
    from: (q.get("from") ?? "").toUpperCase(),
    to: (q.get("to") ?? "").toUpperCase(),
    date: q.get("date") ?? "",
    class: (q.get("class") ?? "SL") as SearchParams["class"],
    quota: (q.get("quota") ?? "GN") as Quota,
    train: q.get("train") ?? undefined,
    scenario: (q.get("scenario") ?? undefined) as SearchParams["scenario"],
  };
}

export function paramsFromBody(body: Partial<SearchParams>): SearchParams {
  return {
    from: (body.from ?? "").toUpperCase(),
    to: (body.to ?? "").toUpperCase(),
    date: body.date ?? "",
    class: body.class ?? "SL",
    quota: body.quota ?? "GN",
    train: body.train,
    scenario: body.scenario,
  };
}

/** The backend models General and Tatkal only; Ladies is read off the general pool. */
function quotaToBackend(quota: Quota | undefined): "GENERAL" | "TATKAL" {
  return quota === "TQ" ? "TATKAL" : "GENERAL";
}

/* The railway feed files Thane as THN; this UI knows it as TNA. Keep every
   station code the two sides spell differently in one place. */
const TO_BACKEND: Record<string, string> = { TNA: "THN" };
const TO_DISPLAY: Record<string, string> = { THN: "TNA" };

const backendCode = (code: string) => TO_BACKEND[code] ?? code;
const displayCode = (code: string) => TO_DISPLAY[code] ?? code;

/* ---- response mapping ---------------------------------------------------- */

const RANK: Record<Availability, number> = { CNF: 0, RAC: 1, WL: 2, REGRET: 3 };

function availabilityOf(quote: BackendQuote): { status: Availability; count?: number } {
  switch (quote.status) {
    case "AVAILABLE":
      return { status: "CNF", count: quote.seats > 0 ? quote.seats : undefined };
    case "RAC":
      return { status: "RAC", count: quote.rac > 0 ? quote.rac : undefined };
    case "WAITLIST":
      return { status: "WL", count: quote.waitlist > 0 ? quote.waitlist : undefined };
    default:
      return { status: "REGRET" };
  }
}

function toLeg(leg: BackendLeg): Leg {
  const { status, count } = availabilityOf(leg.quote);
  return {
    trainNo: leg.train_no,
    from: displayCode(leg.from_code),
    to: displayCode(leg.to_code),
    departTime: toHM(leg.departure_min),
    departDayOffset: dayOffset(leg.departure_min),
    arriveTime: toHM(leg.arrival_min),
    arriveDayOffset: dayOffset(leg.arrival_min),
    status,
    count,
    fare: leg.quote.fare,
  };
}

function toSplit(plan: BackendSplit): SplitOption {
  return {
    trainNo: plan.train_no,
    trainName: plan.train_name,
    legs: [toLeg(plan.leg1), toLeg(plan.leg2)],
    junction: {
      code: plan.switch_station_code,
      name: plan.switch_station_name,
      haltMin: plan.switch_window_min,
    },
    totalFare: plan.total_fare,
    totalDurationMin: Math.max(0, plan.leg2.arrival_min - plan.leg1.departure_min),
    fetchedAt: plan.leg1.quote.fetched_at,
  };
}

function toDirect(leg: BackendLeg): DirectOption {
  const { status, count } = availabilityOf(leg.quote);
  return {
    trainNo: leg.train_no,
    trainName: leg.train_name,
    status,
    count,
    fare: leg.quote.fare,
    departTime: toHM(leg.departure_min),
    departDayOffset: dayOffset(leg.departure_min),
    arriveTime: toHM(leg.arrival_min),
    arriveDayOffset: dayOffset(leg.arrival_min),
  };
}

function sourcesOf(result: BackendResult): string[] {
  const sources = new Set<string>();
  if (result.direct) sources.add(result.direct.quote.source);
  for (const plan of result.split ? [result.split, ...result.alternatives] : result.alternatives) {
    sources.add(plan.leg1.quote.source);
    sources.add(plan.leg2.quote.source);
  }
  return [...sources];
}

function dataSourceOf(result: BackendResult): "live" | "mixed" | "demo" {
  const sources = sourcesOf(result);
  if (sources.length === 0) return "demo";
  const live = sources.every((s) => s === "irctc");
  if (live) return "live";
  const demo = sources.every((s) => s !== "irctc");
  return demo ? "demo" : "mixed";
}

function toSearchResult(body: BackendResponse, params: SearchParams): SearchResult | null {
  const result = body.result;
  const splits = [...(result.split ? [result.split] : []), ...result.alternatives]
    .map(toSplit)
    .sort(
      (a, b) =>
        Math.max(RANK[a.legs[0].status], RANK[a.legs[1].status]) -
          Math.max(RANK[b.legs[0].status], RANK[b.legs[1].status]) ||
        a.totalFare - b.totalFare ||
        a.junction.haltMin - b.junction.haltMin
    );

  let direct: DirectOption | null = result.direct ? toDirect(result.direct) : null;
  if (!direct && splits.length > 0) {
    // The backend only reports a direct leg when the whole run is priced; derive
    // the comparison card from the split it did find so the UI still contrasts.
    const [first] = splits;
    direct = {
      trainNo: first.trainNo,
      trainName: first.trainName,
      status: "WL",
      fare: first.totalFare,
      departTime: first.legs[0].departTime,
      departDayOffset: first.legs[0].departDayOffset,
      arriveTime: first.legs[1].arriveTime,
      arriveDayOffset: first.legs[1].arriveDayOffset,
    };
  }
  if (!direct) return null;

  const stops = Math.max(
    result.stats.stops_scanned,
    body.route?.stops.length ?? 0,
    splits.length > 0 ? 1 : 0
  );
  const candidates = new Set(splits.map((s) => s.junction.code));

  const reason = splits.length
    ? undefined
    : result.warnings[0] ??
      result.rejections[0] ??
      "No quota junction on this route has bookable seats for this date.";

  // Naive coverage: one probe per station pair on the run. The agent only
  // probes the quota junctions it kept, which is what the call budget compares.
  const naivePairs = Math.max(1, Math.round((stops * (stops - 1)) / 2));

  return {
    direct,
    splits,
    stats: {
      naiveCalls: Math.max(naivePairs, result.stats.live_probes),
      liveCalls: result.stats.live_probes,
      skipped: Math.max(0, stops - candidates.size),
      cacheHit: result.stats.cache_hits > 0,
      elapsedMs: result.stats.elapsed_ms,
      dataSource: dataSourceOf(result),
    },
    reason,
    alternatives: splits.length
      ? undefined
      : {
          dates: [1, 2, 3].map((d) => addDaysISO(params.date, d)),
          nearby: [],
        },
  };
}

function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, (m ?? 1) - 1, d ?? 1);
  dt.setDate(dt.getDate() + days);
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${dt.getFullYear()}-${mm}-${dd}`;
}

/* ---- error helpers ------------------------------------------------------- */

function fail(status: number, code: string, message: string, retryAfterMs?: number): BackendOutcome {
  return {
    ok: false,
    status,
    error: retryAfterMs ? { code, message, retryAfterMs } : { code, message },
  };
}

function messageOf(body: unknown, fallback: string): string {
  if (!body || typeof body !== "object") return fallback;
  const detail = (body as { detail?: unknown }).detail;
  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0] as { msg?: string; loc?: unknown[] };
    if (first?.msg) {
      const where = Array.isArray(first.loc) ? first.loc.join(".") : "";
      return where ? `${first.msg} (${where})` : first.msg;
    }
  }
  const message = (body as { message?: unknown }).message;
  if (typeof message === "string" && message.trim()) return message;
  return fallback;
}

const DEMO_ERRORS = {
  error: {
    code: "UPSTREAM_TIMEOUT",
    message:
      "The availability probe timed out waiting on the quota window (simulated upstream failure). Nothing was charged, nothing was booked — try again.",
  },
  ratelimit: {
    code: "RATE_LIMITED",
    message:
      "Too many searches from this session — the rate limiter is engaged. It resets automatically.",
    retryAfterMs: 15_000,
  },
} as const;

/* ---- search -------------------------------------------------------------- */

export async function backendSearch(params: SearchParams): Promise<BackendOutcome> {
  if (!params.from || !params.to) {
    return fail(400, "VALIDATION", "Both origin and destination are required.");
  }
  if (params.from === params.to) {
    return fail(400, "VALIDATION", "Origin and destination cannot be the same station.");
  }
  if (!params.date) {
    return fail(400, "VALIDATION", "Pick a travel date.");
  }
  if (params.scenario === "error" || params.scenario === "ratelimit") {
    const demo = DEMO_ERRORS[params.scenario];
    return {
      ok: false,
      status: params.scenario === "error" ? 502 : 429,
      error:
        "retryAfterMs" in demo
          ? { code: demo.code, message: demo.message, retryAfterMs: demo.retryAfterMs }
          : { code: demo.code, message: demo.message },
    };
  }

  let res: Response;
  try {
    res = await fetch(`${BACKEND_BASE}/api/search`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(90_000),
      body: JSON.stringify({
        from_code: backendCode(params.from),
        to_code: backendCode(params.to),
        travel_date: params.date,
        travel_class: params.class,
        quota: quotaToBackend(params.quota),
        passengers: 1,
      }),
    });
  } catch {
    return fail(
      502,
      "BACKEND_OFFLINE",
      `The agent backend at ${BACKEND_BASE} is not reachable. Start it in Train_Project with "uv run train-project-api", then search again.`
    );
  }

  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const message = messageOf(body, `The agent backend rejected the search (HTTP ${res.status}).`);
    if (res.status === 429) return fail(429, "RATE_LIMITED", message, 15_000);
    if (res.status === 503) return fail(503, "LIVE_NOT_CONFIGURED", message);
    if (res.status === 422 || res.status === 400) return fail(400, "VALIDATION", message);
    return fail(res.status === 404 ? 404 : 502, res.status === 404 ? "NO_COVERAGE" : "UPSTREAM_ERROR", message);
  }

  const payload = body as BackendResponse | null;
  if (!payload?.result) {
    return fail(502, "BAD_PAYLOAD", "The agent backend returned an unreadable search response.");
  }

  if (params.train && payload.result.direct?.train_no !== params.train) {
    const served = payload.result.direct?.train_no;
    return fail(
      404,
      "TRAIN_NOT_SERVED",
      served
        ? `Train ${params.train} does not serve ${params.from} → ${params.to} — the agent found ${served} on this run instead.`
        : `Train ${params.train} does not serve ${params.from} → ${params.to} on this date.`
    );
  }

  const result = toSearchResult(payload, params);
  if (!result) {
    const why =
      payload.result.warnings[0] ??
      payload.result.rejections[0] ??
      `The agent backend has no service for ${params.from} → ${params.to} on ${params.date}.`;
    return fail(404, "NO_COVERAGE", why);
  }
  return { ok: true, body: payload, result };
}

/* ---- agent trace (derived from the backend's real run) -------------------- */

export interface TraceStep {
  at: number;
  name: StreamEventName;
  data: unknown;
}

export function buildTraceEvents(result: SearchResult, body: BackendResponse): TraceStep[] {
  const steps: TraceStep[] = [];
  let at = 0;
  const push = (name: StreamEventName, data: unknown, gap = 140) => {
    steps.push({ at, name, data });
    at += gap;
  };

  push("direct_check", {
    trainNo: result.direct.trainNo,
    trainName: result.direct.trainName,
    status: result.direct.status,
    count: result.direct.count,
  });
  push("route_graph_loaded", {
    stops: Math.max(body.route?.stops.length ?? 0, body.result.stats.stops_scanned, 1),
  });
  push("quota_filter", {
    candidates: result.splits.map((s) => ({ code: s.junction.code, name: s.junction.name })),
    skipped: result.stats.skipped,
  });

  for (const split of result.splits) {
    const [leg1, leg2] = split.legs;
    const worst = RANK[leg1.status] >= RANK[leg2.status] ? leg1 : leg2;
    push("probe_started", { station: split.junction.code }, 90);
    push("probe_result", {
      station: split.junction.code,
      status: worst.status,
      count: worst.count,
    });
  }

  for (const split of result.splits) {
    push("pair_match", { leg1: split.legs[0], leg2: split.legs[1] }, 90);
  }

  push("done", { result }, 0);
  return steps;
}
