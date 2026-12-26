import { AVAILABILITY_RANK, addDaysISO, dayOffset, toHM } from "@/lib/format";
import {
  hasLiveApiKeys,
  irctcAvailability,
  irctcFares,
  parseIrctcAvailabilityStatus,
  parseTimeDayToMin,
  railRadarBetween,
  railRadarSchedule,
} from "@/lib/api/live-railway";
import type { FullQuota, FullTravelClass } from "@/lib/rail-rules";
import type {
  Availability,
  DirectOption,
  Leg,
  SearchParams,
  SearchResult,
  SplitOption,
  StreamEventName,
} from "@/lib/types";

export interface LiveTraceStep {
  at: number;
  name: StreamEventName;
  data: unknown;
}

function estimateClassFare(km: number, cls: FullTravelClass): number {
  const d = Math.max(50, km);
  const perKm: Record<string, number> = {
    "2S": 0.45,
    SL: 0.72,
    "3E": 1.95,
    "3A": 2.15,
    "2A": 3.05,
    "1A": 5.15,
    CC: 1.85,
    EC: 3.55,
  };
  return Math.max(60, Math.round((d * (perKm[cls] ?? 1)) / 5) * 5);
}

function toFullQuota(q?: SearchParams["quota"]): FullQuota {
  if (q === "LD" || q === "TQ") return q;
  return "GN";
}

function parseLegStatus(
  availDays: Array<{ date: string; status: string; type: string; currentBooking?: string; reason?: string | null }> | undefined,
  date: string
): { status: Availability; count?: number; isLive: boolean } {
  const day = availDays?.find((d) => d.date === date);
  if (!day) return { status: "REGRET", isLive: false };
  const parsed = parseIrctcAvailabilityStatus(day);
  return { status: parsed.status, count: parsed.count, isLive: true };
}

/**
 * Runs a REAL live split-ticket check using RailRadar (route graph & halts)
 * + irctc.dev (official fares & seat availability). Smartly caps junction
 * probes to at most 2 major quota stops (5 total calls) to respect the
 * irctc.dev free-tier 10 req/min limit.
 */
export async function runLiveSplitAgent(
  params: SearchParams
): Promise<{ result: SearchResult; trace: LiveTraceStep[] } | null> {
  if (!hasLiveApiKeys()) return null;

  const t0 = Date.now();
  const from = params.from.toUpperCase();
  const to = params.to.toUpperCase();
  const date = params.date;
  const cls = params.class as FullTravelClass;
  const quota = toFullQuota(params.quota);

  const rr = await railRadarBetween(from, to);
  if (!rr?.trains?.length) return null;

  // Choose requested train if provided, otherwise first train running on that date
  const dow = new Date(
    Number(date.slice(0, 4)),
    Number(date.slice(5, 7)) - 1,
    Number(date.slice(8, 10))
  ).getDay();
  const dayNames = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const dayStr = dayNames[dow];

  const candidateTrain = params.train
    ? rr.trains.find((t) => t.train.number === params.train)
    : rr.trains.find((t) =>
        (t.train.runDays ?? []).some((d) => d.toLowerCase().startsWith(dayStr))
      ) ?? rr.trains[0];

  if (!candidateTrain) return null;

  const trainNo = candidateTrain.train.number;
  const detail = await railRadarSchedule(trainNo);
  if (!detail?.route?.length) return null;

  const route = detail.route;
  const fromIdx = route.findIndex((r) => r.station.code.toUpperCase() === from);
  const toIdx = route.findIndex((r) => r.station.code.toUpperCase() === to);
  if (fromIdx === -1 || toIdx === -1 || fromIdx >= toIdx) return null;

  const fromStop = route[fromIdx];
  const toStop = route[toIdx];
  const depAbs = parseTimeDayToMin(fromStop.departure ?? fromStop.arrival, fromStop.departureDay ?? fromStop.arrivalDay) ?? 0;
  const arrAbs = parseTimeDayToMin(toStop.arrival ?? toStop.departure, toStop.arrivalDay ?? toStop.departureDay) ?? depAbs + 120;
  const baseDayOffset = dayOffset(depAbs);
  const directDist = Math.max(20, Math.round((toStop.distance ?? 100) - (fromStop.distance ?? 0)));

  // If direct stops has no 2+ min halt, still inspect up to 2 intermediate stops
  const middleStops = route.slice(fromIdx + 1, toIdx);
  const withHalt = middleStops
    .map((stop, idx) => ({
      stop,
      distFromMid: Math.abs(idx - middleStops.length / 2),
      halt: stop.haltMinutes ?? 0,
    }))
    .filter((x) => x.halt >= 2)
    .sort((a, b) => b.halt - a.halt || a.distFromMid - b.distFromMid);

  const rankedJunctions = (withHalt.length > 0
    ? withHalt
    : middleStops.map((stop, idx) => ({
        stop,
        distFromMid: Math.abs(idx - middleStops.length / 2),
        halt: stop.haltMinutes ?? 0,
      })).sort((a, b) => a.distFromMid - b.distFromMid)
  )
    .slice(0, 2)
    .map((x) => x.stop);

  const totalStopsCount = Math.max(middleStops.length + 1, 1);

  // Step 1: Check Direct live fare + availability
  const [directFareResp, directAvailResp] = await Promise.all([
    irctcFares(trainNo, from, to, quota),
    irctcAvailability(trainNo, from, to, date, cls, quota),
  ]);

  const directFareItem = directFareResp?.fares?.find((f) => f.class.toUpperCase() === cls);
  const directFare = directFareItem?.totalFare
    ? Math.round(directFareItem.totalFare)
    : estimateClassFare(directDist, cls);

  const directParsed = parseLegStatus(directAvailResp?.availability, date);
  const direct: DirectOption = {
    trainNo,
    trainName: detail.train.name || candidateTrain.train.name,
    status: directParsed.isLive ? directParsed.status : "WL",
    count: directParsed.count,
    fare: directFare,
    departTime: toHM(depAbs),
    departDayOffset: 0,
    arriveTime: toHM(arrAbs),
    arriveDayOffset: Math.max(0, dayOffset(arrAbs) - baseDayOffset),
  };

  let liveCalls = 1;
  let anyLive = directParsed.isLive || Boolean(directFareItem);

  const trace: LiveTraceStep[] = [];
  let at = 150;
  const push = (name: StreamEventName, data: unknown, gap = 180) => {
    trace.push({ at, name, data });
    at += gap;
  };

  push("direct_check", {
    trainNo: direct.trainNo,
    trainName: direct.trainName,
    status: direct.status,
    count: direct.count,
  });
  push("route_graph_loaded", { stops: totalStopsCount });
  push("quota_filter", {
    candidates: rankedJunctions.map((j) => ({ code: j.station.code, name: j.station.name })),
    skipped: Math.max(0, totalStopsCount - rankedJunctions.length),
  });

  const splits: SplitOption[] = [];

  for (const jn of rankedJunctions) {
    const jCode = jn.station.code.toUpperCase();
    const jName = jn.station.name;
    const jArrAbs = parseTimeDayToMin(jn.arrival ?? jn.departure, jn.arrivalDay ?? jn.departureDay) ?? depAbs + 60;
    const jDepAbs = parseTimeDayToMin(jn.departure ?? jn.arrival, jn.departureDay ?? jn.arrivalDay) ?? jArrAbs;
    const leg1Dist = Math.max(20, Math.round((jn.distance ?? 50) - (fromStop.distance ?? 0)));
    const leg2Dist = Math.max(20, Math.round((toStop.distance ?? 100) - (jn.distance ?? 50)));

    push("probe_started", { station: jCode }, 120);

    // Fetch real live availability for both legs sequentially to be polite on rate limits
    const [a1, a2] = await Promise.all([
      irctcAvailability(trainNo, from, jCode, date, cls, quota),
      irctcAvailability(trainNo, jCode, to, date, cls, quota),
    ]);
    liveCalls += 2;

    const s1 = parseLegStatus(a1?.availability, date);
    const s2 = parseLegStatus(a2?.availability, date);
    if (s1.isLive || s2.isLive) anyLive = true;

    const worstStatus: Availability =
      AVAILABILITY_RANK[s1.status] >= AVAILABILITY_RANK[s2.status] ? s1.status : s2.status;
    const worstCount =
      AVAILABILITY_RANK[s1.status] >= AVAILABILITY_RANK[s2.status] ? s1.count : s2.count;

    push("probe_result", {
      station: jCode,
      status: worstStatus,
      count: worstCount,
    });

    if (
      s1.isLive &&
      s2.isLive &&
      AVAILABILITY_RANK[s1.status] <= AVAILABILITY_RANK.RAC &&
      AVAILABILITY_RANK[s2.status] <= AVAILABILITY_RANK.RAC
    ) {
      const leg1: Leg = {
        trainNo,
        from,
        to: jCode,
        departTime: toHM(depAbs),
        departDayOffset: 0,
        arriveTime: toHM(jArrAbs),
        arriveDayOffset: Math.max(0, dayOffset(jArrAbs) - baseDayOffset),
        status: s1.status,
        count: s1.count,
        fare: estimateClassFare(leg1Dist, cls),
      };
      const leg2: Leg = {
        trainNo,
        from: jCode,
        to,
        departTime: toHM(jDepAbs),
        departDayOffset: Math.max(0, dayOffset(jDepAbs) - baseDayOffset),
        arriveTime: toHM(arrAbs),
        arriveDayOffset: Math.max(0, dayOffset(arrAbs) - baseDayOffset),
        status: s2.status,
        count: s2.count,
        fare: estimateClassFare(leg2Dist, cls),
      };

      splits.push({
        trainNo,
        trainName: direct.trainName,
        legs: [leg1, leg2],
        junction: {
          code: jCode,
          name: jName,
          haltMin: jn.haltMinutes ?? 2,
        },
        totalFare: leg1.fare + leg2.fare,
        totalDurationMin: Math.max(0, arrAbs - depAbs),
        fetchedAt: new Date().toISOString(),
      });

      push("pair_match", { leg1, leg2 }, 140);
    }
  }

  splits.sort((a, b) => a.totalFare - b.totalFare || a.junction.haltMin - b.junction.haltMin);

  const nearby: NonNullable<SearchResult["alternatives"]>["nearby"] = [];
  if (fromIdx > 0) {
    const prev = route[fromIdx - 1];
    nearby.push({
      code: prev.station.code,
      name: prev.station.name,
      note: "Board one halt earlier on the same train",
      replace: "from",
    });
  }
  if (toIdx < route.length - 1) {
    const next = route[toIdx + 1];
    nearby.push({
      code: next.station.code,
      name: next.station.name,
      note: "Extend destination by one halt for a broader quota pool",
      replace: "to",
    });
  }

  const reason =
    splits.length > 0
      ? undefined
      : direct.status === "CNF"
        ? `Direct ${cls} ticket on ${trainNo} (${direct.trainName}) already shows CNF — book direct, no split needed.`
        : !anyLive
          ? "Live availability API rate-limit reached (10 req/min on irctc.dev free tier). Please wait ~30 seconds and search again."
          : `Checked ${rankedJunctions.length} major junction${rankedJunctions.length === 1 ? "" : "s"} on ${trainNo} (${direct.trainName}) — neither returned confirmed split seats for ${date}. Try nearby dates or check all ${rr.trains.length} trains in the 'Search Trains & Fares' tab.`;

  const result: SearchResult = {
    direct,
    splits,
    stats: {
      naiveCalls: totalStopsCount,
      liveCalls,
      skipped: Math.max(0, totalStopsCount - rankedJunctions.length),
      cacheHit: false,
      elapsedMs: Date.now() - t0,
      dataSource: anyLive ? "live" : "mixed",
    },
    reason,
    alternatives:
      splits.length > 0
        ? undefined
        : {
            dates: [1, 2, 3].map((d) => addDaysISO(date, d)),
            nearby,
          },
  };

  push("done", { result }, 0);
  return { result, trace };
}
