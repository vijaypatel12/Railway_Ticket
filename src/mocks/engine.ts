import { stationByCode } from "@/data/stations";
import { AVAILABILITY_RANK, addDaysISO } from "@/lib/format";
import type { Availability, Quota, SearchApiError, SearchResult, TravelClass, Leg, SplitOption } from "@/lib/types";
import { findTrainServing, stopIndex, toHM, dayOf, TRAINS, type Train } from "./timetable";

/* ---------------------------------------------------------------------------
   Mock agent engine.
   - Generates every value relative to the user's chosen date.
   - Streams a realistic decision trace (direct check -> route graph ->
     quota filter -> parallel probes -> same-train pairing).
   - Keeps a 45s response cache (so a repeated search shows the "cached"
     badge) and a small rate limiter (so the retry-countdown state is real).
--------------------------------------------------------------------------- */

const CACHE_TTL_MS = 45_000;
const RATE_WINDOW_MS = 30_000;
const RATE_MAX = 8;

const CLASS_FACTOR: Record<TravelClass, number> = { SL: 1, "3A": 2.7, "2A": 3.9, "1A": 6.6 };

/** Tatkal carries a premium surcharge over the base class fare. */
const QUOTA_FARE_MULT: Record<Quota, number> = { GN: 1, LD: 1, TQ: 1.25 };

function classFare(sl: number, cls: TravelClass, quota: Quota = "GN"): number {
  return Math.max(60, Math.round((sl * CLASS_FACTOR[cls] * QUOTA_FARE_MULT[quota]) / 5) * 5);
}

interface LegSpec {
  status: Availability;
  count?: number;
}
interface JunctionSpec {
  code: string;
  /** true when the station sits upstream of the origin — probe always regrets */
  upstream?: boolean;
  /** per-class leg statuses; a missing class means both legs REGRET */
  legs: Partial<Record<TravelClass, [LegSpec, LegSpec]>>;
  legFaresSL: [number, number];
}
interface RouteScenario {
  naiveCalls: number;
  direct: Record<TravelClass, LegSpec>;
  directFareSL: number;
  junctions: JunctionSpec[];
  reasonNoSplit?: string;
  nearby?: { code: string; name: string; note: string; replace: "from" | "to" }[];
}

const REG: LegSpec = { status: "REGRET" };

const SCENARIOS: Record<string, RouteScenario> = {
  "BPL-CSMT": {
    naiveCalls: 118,
    direct: {
      SL: { status: "WL", count: 34 },
      "3A": { status: "WL", count: 21 },
      "2A": { status: "CNF", count: 6 },
      "1A": { status: "CNF", count: 2 },
    },
    directFareSL: 495,
    junctions: [
      { code: "ET", upstream: true, legs: {}, legFaresSL: [0, 0] },
      {
        code: "BSL",
        legs: {
          SL: [{ status: "RAC", count: 2 }, { status: "CNF" }],
          "3A": [{ status: "WL", count: 18 }, { status: "CNF" }],
          "2A": [{ status: "WL", count: 5 }, { status: "CNF" }],
        },
        legFaresSL: [320, 295],
      },
      {
        code: "NK",
        legs: {
          SL: [{ status: "CNF" }, { status: "CNF" }],
          "3A": [{ status: "CNF" }, { status: "CNF" }],
          "2A": [{ status: "CNF" }, { status: "CNF" }],
        },
        legFaresSL: [385, 195],
      },
      {
        code: "KYN",
        legs: {
          SL: [{ status: "WL", count: 9 }, { status: "CNF" }],
          "3A": [{ status: "CNF" }, { status: "CNF" }],
          "2A": [{ status: "WL", count: 3 }, { status: "CNF" }],
        },
        legFaresSL: [445, 90],
      },
    ],
  },
  "ET-CSMT": {
    naiveCalls: 122,
    direct: {
      SL: { status: "WL", count: 21 },
      "3A": { status: "WL", count: 9 },
      "2A": { status: "CNF", count: 4 },
      "1A": { status: "CNF", count: 2 },
    },
    directFareSL: 540,
    junctions: [
      {
        code: "BSL",
        legs: {
          SL: [{ status: "CNF" }, { status: "CNF" }],
          "3A": [{ status: "RAC", count: 1 }, { status: "CNF" }],
          "2A": [{ status: "WL", count: 6 }, { status: "CNF" }],
        },
        legFaresSL: [305, 295],
      },
      {
        code: "NK",
        legs: {
          SL: [{ status: "CNF" }, { status: "CNF" }],
          "3A": [{ status: "CNF" }, { status: "CNF" }],
          "2A": [{ status: "CNF" }, { status: "CNF" }],
        },
        legFaresSL: [445, 195],
      },
      {
        code: "KYN",
        legs: {
          SL: [{ status: "RAC", count: 2 }, { status: "CNF" }],
          "3A": [{ status: "WL", count: 11 }, { status: "CNF" }],
          "2A": [{ status: "WL", count: 4 }, { status: "CNF" }],
        },
        legFaresSL: [555, 90],
      },
    ],
  },
  "NGP-TNA": {
    naiveCalls: 96,
    direct: {
      SL: { status: "WL", count: 47 },
      "3A": { status: "WL", count: 15 },
      "2A": { status: "CNF", count: 5 },
      "1A": { status: "CNF", count: 2 },
    },
    directFareSL: 515,
    junctions: [
      {
        code: "BSL",
        legs: {
          SL: [{ status: "WL", count: 15 }, { status: "CNF" }],
          "3A": [{ status: "RAC", count: 3 }, { status: "CNF" }],
          "2A": [{ status: "WL", count: 7 }, { status: "CNF" }],
        },
        legFaresSL: [260, 280],
      },
      {
        code: "NK",
        legs: {
          SL: [{ status: "CNF" }, { status: "CNF" }],
          "3A": [{ status: "CNF" }, { status: "CNF" }],
          "2A": [{ status: "CNF" }, { status: "CNF" }],
        },
        legFaresSL: [405, 130],
      },
      {
        code: "KYN",
        legs: {
          SL: [{ status: "WL", count: 8 }, { status: "CNF" }],
          "3A": [{ status: "WL", count: 12 }, { status: "CNF" }],
          "2A": [{ status: "WL", count: 5 }, { status: "CNF" }],
        },
        legFaresSL: [470, 65],
      },
    ],
  },
  "PUNE-CSMT": {
    naiveCalls: 8,
    direct: {
      SL: { status: "REGRET" },
      "3A": { status: "REGRET" },
      "2A": { status: "REGRET" },
      "1A": { status: "REGRET" },
    },
    directFareSL: 120,
    junctions: [],
    reasonNoSplit:
      "The 11077 Jhelum Express makes 8 stops between Pune Jn and Mumbai CSMT, and none of them hold a GN quota pool the agent can split a ticket against — this run is simply too short to split.",
    nearby: [
      { code: "LNL", name: "Lonavala", note: "Board one halt earlier on the same line", replace: "from" },
      { code: "KYN", name: "Kalyan Jn", note: "Alight earlier, then a 45-min suburban hop to CSMT", replace: "to" },
    ],
  },
};

/* ---- Generic fallback for any other pair covered by the sandbox timetable */

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function genericScenario(train: Train, from: string, to: string, params: { date: string; class: TravelClass }): RouteScenario {
  const i = stopIndex(train, from);
  const j = stopIndex(train, to);
  const middle = train.stops.slice(i + 1, j);
  const h = hash(`${from}-${to}-${params.date}-${params.class}`);
  const lucky = h % 2 === 0 && middle.length > 0;
  // Keep at most 3 major intermediate stops so the call-budget meter shows smart pruning
  const picked = middle.filter((_, idx) => idx === Math.floor(middle.length / 2) || (middle.length >= 4 && (idx === 1 || idx === middle.length - 2))).slice(0, 3);
  const effectiveJunctions = picked.length > 0 ? picked : middle.slice(0, 2);
  const luckyIdx = lucky ? Math.floor(effectiveJunctions.length / 2) : -1;

  const durationSL = (a: number, b: number) => Math.round(Math.max(60, (b - a) * 0.5));
  const stopsCount = Math.max(middle.length + 1, 10 + (h % 20)); // plausible "downstream stops indexed" figure
  const depAt = (idx: number) => train.stops[idx].depMin ?? train.stops[idx].arrMin ?? 0;

  return {
    naiveCalls: stopsCount,
    direct: { [params.class]: { status: "WL", count: 5 + (h % 45) } } as Partial<Record<TravelClass, LegSpec>> as Record<TravelClass, LegSpec>,
    directFareSL: durationSL(depAt(i), train.stops[j].arrMin ?? depAt(j)),
    junctions: effectiveJunctions.map((stop, idx) => {
      const sDep = stop.depMin ?? stop.arrMin ?? 0;
      const leg1SL = durationSL(depAt(i), stop.arrMin ?? sDep) + 30;
      const leg2SL = durationSL(sDep, train.stops[j].arrMin ?? depAt(j)) + 30;
      if (idx === luckyIdx) {
        return { code: stop.code, legs: { [params.class]: [{ status: "CNF" }, { status: "CNF" }] } as Partial<Record<TravelClass, [LegSpec, LegSpec]>>, legFaresSL: [leg1SL, leg2SL] };
      }
      return { code: stop.code, legs: {}, legFaresSL: [leg1SL, leg2SL] };
    }),
    reasonNoSplit: "No quota junction on this route has bookable seats for this date.",
  };
}

/* ---- Availability helpers ------------------------------------------------ */

function worst(a: LegSpec, b: LegSpec): LegSpec {
  const w = AVAILABILITY_RANK[a.status] >= AVAILABILITY_RANK[b.status] ? a : b;
  return w;
}

/* ---- Quota pools ---------------------------------------------------------- */

/**
 * Reshapes a GN availability figure for the smaller LD / TQ pools so the
 * search genuinely reacts to the quota the user picked:
 *  - LD (ladies): a small pooled berth set — waitlists run deeper, RAC scarcer.
 *  - TQ (tatkal): no RAC exists — segments are either available or TQWL.
 */
function quotaTuneSpec(spec: LegSpec, quota: Quota): LegSpec {
  if (quota === "GN" || spec.status === "CNF" || spec.status === "REGRET") return spec;
  const count = spec.count;
  if (quota === "LD") {
    if (spec.status === "WL") return { status: "WL", count: count == null ? 16 : Math.ceil(count * 1.3) + 2 };
    return { status: "RAC", count: count == null ? 4 : count * 2 };
  }
  if (spec.status === "RAC") return { status: "WL", count: count ?? 3 };
  return { status: "WL", count: count == null ? 42 : Math.ceil(count * 1.6) + 8 };
}

function tuneScenario(s: RouteScenario, quota: Quota): RouteScenario {
  if (quota === "GN") return s;
  return {
    ...s,
    direct: Object.fromEntries(
      Object.entries(s.direct).map(([k, v]) => [k, quotaTuneSpec(v, quota)])
    ) as Record<TravelClass, LegSpec>,
    junctions: s.junctions.map((j) => ({
      ...j,
      legs: Object.fromEntries(
        Object.entries(j.legs).map(([k, pair]) => [k, pair.map((sp) => quotaTuneSpec(sp, quota))])
      ) as Partial<Record<TravelClass, [LegSpec, LegSpec]>>,
    })),
  };
}

/* ---- Result builder ------------------------------------------------------- */

export interface ResolvedSearch {
  train: Train;
  scenario: RouteScenario;
  params: {
    from: string;
    to: string;
    date: string;
    class: TravelClass;
    quota?: Quota;
    train?: string;
    scenario?: "slow" | "error" | "ratelimit";
  };
}

export function resolveSearch(params: ResolvedSearch["params"]): { ok: true; search: ResolvedSearch } | { ok: false; error: SearchApiError; status: number } {
  const { from, to, date, class: cls, train: trainFilter } = params;

  if (!from || !to) {
    return { ok: false, status: 400, error: { code: "VALIDATION", message: "Both origin and destination are required." } };
  }
  if (from === to) {
    return { ok: false, status: 400, error: { code: "VALIDATION", message: "Origin and destination cannot be the same station." } };
  }
  const today = new Date();
  const t = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  if (date < t) {
    return { ok: false, status: 400, error: { code: "VALIDATION", message: "Travel date cannot be in the past." } };
  }

  const key = `${from}-${to}`;
  let train = findTrainServing(from, to);
  if (trainFilter) {
    const t2 = TRAINS.find((x) => x.trainNo === trainFilter);
    const covers = t2 && stopIndex(t2, from) !== -1 && stopIndex(t2, to) !== -1 && stopIndex(t2, from) < stopIndex(t2, to);
    if (!covers) {
      return {
        ok: false,
        status: 404,
        error: {
          code: "TRAIN_NOT_SERVED",
          message: `Train ${trainFilter} does not serve ${from} → ${to} in the sandbox timetable.`,
        },
      };
    }
    train = t2;
  }
  if (!train) {
    return {
      ok: false,
      status: 404,
      error: {
        code: "NO_COVERAGE",
        message: `The sandbox timetable does not cover ${from} → ${to}. Try a preset route or another station pair served by our sandbox corridor trains.`,
      },
    };
  }

  const scenario = tuneScenario(SCENARIOS[key] ?? genericScenario(train, from, to, params), params.quota ?? "GN");
  return { ok: true, search: { train, scenario, params } };
}

function buildLeg(train: Train, fromCode: string, toCode: string, spec: LegSpec, fareSL: number, cls: TravelClass, quota: Quota): Leg {
  const i = stopIndex(train, fromCode);
  const j = stopIndex(train, toCode);
  const dep = train.stops[i].depMin ?? train.stops[i].arrMin ?? 0;
  const arr = train.stops[j].arrMin ?? train.stops[j].depMin ?? 0;
  return {
    trainNo: train.trainNo,
    from: fromCode,
    to: toCode,
    departTime: toHM(dep),
    departDayOffset: dayOf(dep),
    arriveTime: toHM(arr),
    arriveDayOffset: dayOf(arr),
    status: spec.status,
    count: spec.count,
    fare: classFare(fareSL, cls, quota),
  };
}

function buildResult(search: ResolvedSearch, elapsedMs: number): SearchResult {
  const { train, scenario, params } = search;
  const cls = params.class;
  const quota = params.quota ?? "GN";
  const fromI = stopIndex(train, params.from);
  const toJ = stopIndex(train, params.to);

  const fromDep = train.stops[fromI].depMin ?? train.stops[fromI].arrMin ?? 0;
  const toArr = train.stops[toJ].arrMin ?? train.stops[toJ].depMin ?? 0;

  const direct = {
    trainNo: train.trainNo,
    trainName: train.trainName,
    ...scenario.direct[cls],
    fare: classFare(scenario.directFareSL, cls, quota),
    departTime: toHM(fromDep),
    departDayOffset: dayOf(fromDep),
    arriveTime: toHM(toArr),
    arriveDayOffset: dayOf(toArr),
  };

  const splits: SplitOption[] = [];
  let probes = 0;
  for (const jn of scenario.junctions) {
    if (jn.upstream) {
      probes++;
      continue;
    }
    const [l1spec, l2spec] = jn.legs[cls] ?? [REG, REG];
    probes++;
    const pairStatus = worst(l1spec, l2spec);
    if (AVAILABILITY_RANK[pairStatus.status] <= AVAILABILITY_RANK.RAC) {
      const leg1 = buildLeg(train, params.from, jn.code, l1spec, jn.legFaresSL[0], cls, quota);
      const leg2 = buildLeg(train, jn.code, params.to, l2spec, jn.legFaresSL[1], cls, quota);
      const jStop = train.stops[stopIndex(train, jn.code)];
      splits.push({
        trainNo: train.trainNo,
        trainName: train.trainName,
        legs: [leg1, leg2],
        junction: {
          code: jn.code,
          name: stationByCode(jn.code)?.name ?? jn.code,
          haltMin: jStop.haltMin,
        },
        totalFare: leg1.fare + leg2.fare,
        totalDurationMin: toArr - fromDep,
        fetchedAt: new Date().toISOString(),
      });
    }
  }

  splits.sort((a, b) => {
    const ra =
      AVAILABILITY_RANK[a.legs[0].status] >= AVAILABILITY_RANK[a.legs[1].status]
        ? AVAILABILITY_RANK[a.legs[0].status]
        : AVAILABILITY_RANK[a.legs[1].status];
    const rb =
      AVAILABILITY_RANK[b.legs[0].status] >= AVAILABILITY_RANK[b.legs[1].status]
        ? AVAILABILITY_RANK[b.legs[0].status]
        : AVAILABILITY_RANK[b.legs[1].status];
    return ra - rb || a.totalFare - b.totalFare || a.junction.haltMin - b.junction.haltMin;
  });

  const candidates = scenario.junctions.length;
  const directAvailable = scenario.direct[cls].status === "CNF";

  let reason: string | undefined;
  if (splits.length === 0) {
    if (directAvailable) {
      reason = `Direct ${cls} is available on ${train.trainNo} — book direct, no split needed.`;
    } else {
      reason = scenario.reasonNoSplit ?? "No quota junction on this route has seats for this date.";
    }
  }

  const result: SearchResult = {
    direct,
    splits,
    stats: {
      naiveCalls: scenario.naiveCalls,
      liveCalls: 1 + probes,
      skipped: Math.max(0, scenario.naiveCalls - candidates),
      cacheHit: false,
      elapsedMs,
    },
    reason,
    alternatives:
      splits.length === 0
        ? {
            dates: [1, 2, 3].map((d) => addDaysISO(params.date, d)),
            nearby: scenario.nearby ?? [],
          }
        : undefined,
  };
  return result;
}

/* ---- Cache + rate limiter (module state, honest and tiny) ---------------- */

const cache = new Map<string, { result: SearchResult; at: number }>();
const hits: number[] = [];

function cacheKey(params: ResolvedSearch["params"]): string {
  return [params.from, params.to, params.date, params.class, params.quota ?? "GN", params.train ?? ""].join("|");
}

function checkRateLimit(): SearchApiError | null {
  const now = Date.now();
  while (hits.length && now - hits[0] > RATE_WINDOW_MS) hits.shift();
  if (hits.length >= RATE_MAX) {
    const retryAfterMs = Math.max(1000, RATE_WINDOW_MS - (now - hits[0]));
    return {
      code: "RATE_LIMITED",
      message: "Too many searches from this session — the rate limiter is engaged. It resets automatically.",
      retryAfterMs,
    };
  }
  hits.push(now);
  return null;
}

/* ---- Stream plan ---------------------------------------------------------- */

export interface StreamStep {
  at: number; // ms after stream start
  name: string;
  data: unknown;
}

export interface StreamPlan {
  steps: StreamStep[];
  kind: "fresh" | "cached" | "error";
}

export function buildStreamPlan(params: ResolvedSearch["params"]): StreamPlan {
  const rateErr = params.scenario === "ratelimit" ? { code: "RATE_LIMITED", message: "Too many searches from this session — the rate limiter is engaged. It resets automatically.", retryAfterMs: 15_000 } : checkRateLimit();
  if (rateErr) {
    return { kind: "error", steps: [{ at: 150, name: "error", data: rateErr }] };
  }

  const resolved = resolveSearch(params);
  if (!resolved.ok) {
    return { kind: "error", steps: [{ at: 200, name: "error", data: resolved.error }] };
  }

  const { train, scenario, params: p } = resolved.search;
  const cls = p.class;
  const key = cacheKey(p);
  const cached = cache.get(key);
  const now = Date.now();

  if (cached && now - cached.at < CACHE_TTL_MS && p.scenario !== "error" && p.scenario !== "slow") {
    // Cached replay: the whole trace replays almost instantly, badge says cached.
    const steps: StreamStep[] = [];
    let t = 60;
    const push = (name: string, data: unknown) => {
      steps.push({ at: t, name, data });
      t += 70;
    };
    const directSpec = scenario.direct[cls];
    push("direct_check", { trainNo: train.trainNo, trainName: train.trainName, status: directSpec.status, count: directSpec.count, replay: true });
    push("route_graph_loaded", { stops: scenario.naiveCalls });
    push("quota_filter", {
      candidates: scenario.junctions.map((j) => ({ code: j.code, name: stationByCode(j.code)?.name ?? j.code })),
      skipped: Math.max(0, scenario.naiveCalls - scenario.junctions.length),
    });
    for (const jn of scenario.junctions) {
      const [l1, l2] = jn.legs[cls] ?? [REG, REG];
      const w = jn.upstream ? REG : worst(l1, l2);
      push("probe_started", { station: jn.code });
      push("probe_result", { station: jn.code, status: w.status, count: w.count, replay: true });
    }
    const replay = cached.result;
    for (const s of replay.splits) {
      push("pair_match", { leg1: s.legs[0], leg2: s.legs[1] });
    }
    const result: SearchResult = {
      ...replay,
      stats: {
        ...replay.stats,
        cacheHit: true,
        liveCalls: 0,
        elapsedMs: t + 120,
        cacheAgeMs: now - cached.at,
      },
    };
    push("done", { result });
    return { kind: "cached", steps };
  }

  /* Fresh run -------------------------------------------------------------- */
  const slow = p.scenario === "slow";
  const errMode = p.scenario === "error";
  const mult = slow ? 3 : 1;
  const base = slow ? 3200 : 0;

  const steps: StreamStep[] = [];
  const at = (ms: number) => base + Math.round(ms * mult);

  const directSpec = scenario.direct[cls];
  steps.push({ at: at(350), name: "direct_check", data: { trainNo: train.trainNo, trainName: train.trainName, status: directSpec.status, count: directSpec.count } });
  steps.push({ at: at(900), name: "route_graph_loaded", data: { stops: scenario.naiveCalls } });
  steps.push({
    at: at(1400),
    name: "quota_filter",
    data: {
      candidates: scenario.junctions.map((j) => ({ code: j.code, name: stationByCode(j.code)?.name ?? j.code })),
      skipped: Math.max(0, scenario.naiveCalls - scenario.junctions.length),
    },
  });

  let t = 1900;
  for (const jn of scenario.junctions) {
    steps.push({ at: at(t), name: "probe_started", data: { station: jn.code } });
    const [l1, l2] = jn.legs[cls] ?? [REG, REG];
    const w = jn.upstream ? REG : worst(l1, l2);
    steps.push({ at: at(t + 650), name: "probe_result", data: { station: jn.code, status: w.status, count: w.count } });
    t += 850;
  }

  if (errMode) {
    steps.push({
      at: at(t + 500),
      name: "error",
      data: {
        code: "UPSTREAM_TIMEOUT",
        message: "The availability probe timed out waiting on the quota window (simulated upstream failure). Nothing was charged, nothing was booked — try again.",
      },
    });
    return { kind: "error", steps };
  }

  const result = buildResult(resolved.search, at(t) + 600 + 500);
  for (const s of result.splits) {
    steps.push({ at: at(t + 500), name: "pair_match", data: { leg1: s.legs[0], leg2: s.legs[1] } });
    t += 400;
  }
  steps.push({ at: at(t + 600), name: "done", data: { result } });

  cache.set(key, { result, at: now });
  return { kind: "fresh", steps };
}

/* ---- POST /api/search ----------------------------------------------------- */

export async function computeSearch(params: ResolvedSearch["params"]): Promise<{ result?: SearchResult; error?: SearchApiError; status: number }> {
  const rateErr = checkRateLimit();
  if (rateErr) return { error: rateErr, status: 429 };

  const resolved = resolveSearch(params);
  if (!resolved.ok) return { error: resolved.error, status: resolved.status };

  await new Promise((r) => setTimeout(r, 450)); // small realism delay for the snapshot path

  const key = cacheKey(params);
  const cached = cache.get(key);
  const now = Date.now();
  if (cached && now - cached.at < CACHE_TTL_MS) {
    return {
      status: 200,
      result: {
        ...cached.result,
        stats: { ...cached.result.stats, cacheHit: true, liveCalls: 0, elapsedMs: 480, cacheAgeMs: now - cached.at },
      },
    };
  }
  const result = buildResult(resolved.search, 560);
  cache.set(key, { result, at: now });
  return { status: 200, result };
}
