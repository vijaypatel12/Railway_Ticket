import { addDaysISO, toHM } from "@/lib/format";
import {
  CLASS_DISPLAY_ORDER,
  CLASS_META,
  DAY_NAMES,
  type ChartType,
  type FullQuota,
  type FullTravelClass,
  type TrainType,
} from "@/lib/rail-rules";
import {
  fmtTime12,
  searchCatalogTrains,
  type ClassFareDetail,
  type DateAvailabilitySlot,
  type ScheduleStopView,
  type TrainChartInfo,
  type TrainSearchEntry,
  type TrainSearchResponse,
} from "@/lib/train-catalog";
import {
  computeDayOffsetFromPair,
  hasLiveApiKeys,
  irctcAvailability,
  irctcFares,
  irctcSearchTrains,
  isValidClassCode,
  normalizeTrainType,
  parseIrctcAvailabilityStatus,
  parseRunDays,
  railRadarBetween,
  railRadarSchedule,
  type IrctcAvailabilityResponse,
  type IrctcFareResponse,
  type RailRadarTrainDetail,
} from "@/lib/api/live-railway";

/* ---------------------------------------------------------------------------
   Live Railway Search Aggregator
   - Primary trains list: RailRadar (/v1/trains/between/{from}/{to})
   - Backup trains list:  irctc.dev (/api/v1/trains/search)
   - Live fares (ALL classes): irctc.dev (/api/v1/trains/{no}/fare)
   - Live seat availability (14 days): irctc.dev (/api/v1/trains/{no}/availability)
   - Live schedule & coach composition: RailRadar (/v1/trains/{no}?haltsOnly=true)
--------------------------------------------------------------------------- */

function dayOfWeekISO(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1).getDay();
}

function isSuperfast(type: TrainType): boolean {
  return (
    type === "SF Express" ||
    type === "Rajdhani" ||
    type === "Shatabdi" ||
    type === "Vande Bharat" ||
    type === "Intercity"
  );
}

function estimateBaseFare(km: number, cls: FullTravelClass, type: TrainType): number {
  const d = Math.max(50, km);
  const taper = d <= 200 ? 1.0 : d <= 500 ? 0.92 : d <= 1000 ? 0.84 : 0.78;
  const perKm: Record<FullTravelClass, number> = {
    "2S": 0.42,
    SL: 0.68,
    "3E": 1.85,
    "3A": 2.05,
    "2A": 2.95,
    "1A": 5.05,
    CC: 1.75,
    EC: 3.45,
  };
  const boost = type === "Rajdhani" || type === "Vande Bharat" || type === "Shatabdi" ? 1.18 : 1.0;
  const minBase: Record<FullTravelClass, number> = {
    "2S": 55,
    SL: 125,
    "3E": 390,
    "3A": 440,
    "2A": 635,
    "1A": 1075,
    CC: 340,
    EC: 690,
  };
  return Math.round(Math.max(minBase[cls], d * perKm[cls] * taper * boost) / 5) * 5;
}

function defaultClassesForType(type: TrainType): FullTravelClass[] {
  if (type === "Vande Bharat" || type === "Shatabdi") return ["CC", "EC"];
  if (type === "Rajdhani") return ["3A", "2A", "1A"];
  if (type === "AC Express") return ["3E", "3A", "2A", "1A"];
  if (type === "Amrit Bharat") return ["2S", "SL"];
  if (type === "Intercity") return ["2S", "CC"];
  return ["SL", "3A", "2A"];
}

function buildChartForLive(type: TrainType, departHM: string, date: string, runsOnDate: boolean): TrainChartInfo {
  const [dh, dm] = departHM.split(":").map(Number);
  const depMin = (Number.isFinite(dh) ? dh : 12) * 60 + (Number.isFinite(dm) ? dm : 0);
  const isMorning = depMin < 12 * 60;
  const firstMin = isMorning ? 20 * 60 : Math.max(0, depMin - 240);
  const secondMin = (depMin - 30 + 1440) % 1440;

  const chartType: ChartType =
    type === "Rajdhani" || type === "Shatabdi"
      ? "DYNAMIC_FLEXI"
      : type === "Vande Bharat" || type === "Intercity"
        ? "CHAIR_CAR"
        : "STANDARD_2STAGE";

  return {
    type: chartType,
    firstChartTime: isMorning
      ? `${fmtTime12(toHM(firstMin))} (Prev Day)`
      : `${fmtTime12(toHM(firstMin))} (4 hrs prior)`,
    firstChartRule: isMorning
      ? "For early/morning trains (00:00–12:00), 1st chart is prepared the previous evening around 8:00 PM."
      : "Prepared ~4 hours before scheduled departure from the charting station.",
    secondChartTime: `${fmtTime12(toHM(secondMin))} (30 mins prior)`,
    secondChartRule: "Final reservation chart releases 30 minutes before departure after Current Booking closes.",
    currentBookingOpen: false,
    chartStatusForDate: runsOnDate ? "NOT_PREPARED" : "NOT_RUNNING",
    chartStatusLabel: runsOnDate ? "Live status available on tap" : "Not Running",
    autoUpgradeEligible: type !== "Rajdhani" && type !== "Shatabdi" && type !== "Vande Bharat",
    pantryAvailable: type === "Rajdhani" || type === "Shatabdi" || type === "Vande Bharat",
    eCateringAvailable: true,
    dynamicPricing: type === "Rajdhani" || type === "Shatabdi",
  };
}

function buildClassFaresFromLive(opts: {
  type: TrainType;
  distanceKm: number;
  date: string;
  runsOnDate: boolean;
  quota: FullQuota;
  fareResp: IrctcFareResponse | null;
  availByClass: Map<FullTravelClass, IrctcAvailabilityResponse>;
  knownClasses?: string[];
}): ClassFareDetail[] {
  const { type, distanceKm, date, runsOnDate, quota, fareResp, availByClass, knownClasses } = opts;

  const classSet = new Set<FullTravelClass>();
  if (fareResp?.fares?.length) {
    for (const f of fareResp.fares) {
      const code = f.class.toUpperCase();
      if (isValidClassCode(code)) classSet.add(code);
    }
  }
  if (classSet.size === 0 && knownClasses?.length) {
    for (const c of knownClasses) {
      const code = c.toUpperCase();
      if (isValidClassCode(code)) classSet.add(code);
    }
  }
  if (classSet.size === 0) {
    for (const c of defaultClassesForType(type)) classSet.add(c);
  }

  const ordered = CLASS_DISPLAY_ORDER.filter((c) => classSet.has(c));
  const sf = isSuperfast(type);

  return ordered.map((clsCode) => {
    const meta = CLASS_META[clsCode];
    const liveFare = fareResp?.fares?.find((f) => f.class.toUpperCase() === clsCode);
    const liveAvailResp = availByClass.get(clsCode);
    const liveDay = liveAvailResp?.availability?.find((d) => d.date === date);
    const parsedAvail = liveDay ? parseIrctcAvailabilityStatus(liveDay) : null;

    let baseFare: number;
    let reservationCharge: number;
    let superfastCharge: number;
    let cateringCharge: number;
    let dynamicCharge: number;
    let tatkalCharge: number;
    let gst: number;
    let totalFare: number;
    let isLiveFare = false;

    if (liveFare && liveFare.totalFare > 0) {
      isLiveFare = true;
      const b = liveFare.breakup ?? {};
      baseFare = Math.round(b.baseFare ?? liveFare.totalFare);
      reservationCharge = Math.round(b.reservationCharge ?? 0);
      superfastCharge = Math.round(b.superfastCharge ?? 0);
      cateringCharge = Math.round(b.cateringCharge ?? 0);
      dynamicCharge = Math.round(b.dynamicFare ?? 0);
      tatkalCharge = Math.round(b.tatkalCharge ?? 0);
      gst = Math.round(b.gst ?? 0);
      totalFare = Math.round(liveFare.totalFare);
    } else {
      baseFare = estimateBaseFare(distanceKm, clsCode, type);
      reservationCharge = meta.baseResCharge;
      superfastCharge = sf ? meta.sfCharge : 0;
      cateringCharge = 0;
      dynamicCharge = 0;
      tatkalCharge = quota === "TQ" || quota === "PT" ? (meta.isAC ? 300 : 100) : 0;
      const sub = baseFare + reservationCharge + superfastCharge + tatkalCharge;
      gst = meta.isAC ? Math.round(sub * 0.05) : 0;
      totalFare = sub + gst;
    }

    const convenienceFeeUPI = meta.isAC ? 23.6 : 11.8;
    const convenienceFeeCard = meta.isAC ? 35.4 : 17.7;

    const status = parsedAvail ? parsedAvail.status : runsOnDate ? "CNF" : "REGRET";
    const count = parsedAvail?.count;
    const rawStatus = parsedAvail
      ? parsedAvail.rawStatus
      : runsOnDate
        ? "Tap for Live"
        : "NOT RUN";

    return {
      code: clsCode,
      name: liveFare?.className ?? meta.name,
      shortName: meta.shortName,
      isAC: meta.isAC,
      baseFare,
      reservationCharge,
      superfastCharge,
      cateringCharge,
      dynamicCharge,
      tatkalCharge,
      gst,
      totalFare,
      convenienceFeeUPI,
      convenienceFeeCard,
      totalWithUPI: Math.round((totalFare + convenienceFeeUPI) * 100) / 100,
      totalWithCard: Math.round((totalFare + convenienceFeeCard) * 100) / 100,
      insuranceFee: 0.45,
      status,
      count,
      rawStatus,
      currentBooking: parsedAvail?.currentBooking ?? false,
      isLiveFare,
      isLiveAvailability: Boolean(parsedAvail),
      confirmChancePct: status === "CNF" ? 100 : status === "RAC" ? 88 : status === "WL" ? 45 : 0,
      berthLayout: meta.berthLayout,
      tatkalOpen: meta.tatkalOpen,
    };
  });
}

function buildDateStrip(opts: {
  date: string;
  runsDays: number[];
  primaryClass: FullTravelClass;
  liveAvail?: IrctcAvailabilityResponse;
}): DateAvailabilitySlot[] {
  const { date, runsDays, primaryClass, liveAvail } = opts;
  const slots: DateAvailabilitySlot[] = [];

  for (let i = 0; i < 7; i++) {
    const d = addDaysISO(date, i);
    const dow = dayOfWeekISO(d);
    const runs = runsDays.includes(dow);
    const [, mm, dd] = d.split("-").map(Number);
    const dtObj = new Date(Number(d.slice(0, 4)), (mm ?? 1) - 1, dd ?? 1);
    const liveItem = liveAvail?.availability?.find((a) => a.date === d);
    const parsed = liveItem ? parseIrctcAvailabilityStatus(liveItem) : null;

    slots.push({
      date: d,
      dayShort: DAY_NAMES[dow],
      dayNum: dd ?? 1,
      monthShort: dtObj.toLocaleDateString("en-IN", { month: "short" }),
      runs,
      status: !runs ? "NOT_RUN" : parsed ? parsed.status : "CNF",
      count: parsed?.count,
      rawStatus: !runs ? "No Train" : parsed ? parsed.rawStatus : "Check Live",
      primaryClass,
    });
  }

  return slots;
}

function mapScheduleFromRailRadar(
  detail: RailRadarTrainDetail,
  from: string,
  to: string
): ScheduleStopView[] {
  const route = detail.route ?? [];
  const fromIdx = route.findIndex((r) => r.station.code.toUpperCase() === from);
  const toIdx = route.findIndex((r) => r.station.code.toUpperCase() === to);
  const baseDay = fromIdx >= 0 ? (route[fromIdx].departureDay ?? route[fromIdx].arrivalDay ?? 1) : 1;

  return route.map((r, idx) => ({
    code: r.station.code,
    name: r.station.name,
    arrTime: r.arrival ? fmtTime12(r.arrival.slice(0, 5)) : null,
    depTime: r.departure ? fmtTime12(r.departure.slice(0, 5)) : null,
    arrDayOffset: r.arrivalDay != null ? Math.max(0, r.arrivalDay - baseDay) : 0,
    depDayOffset: r.departureDay != null ? Math.max(0, r.departureDay - baseDay) : 0,
    haltMin: r.haltMinutes ?? 0,
    km: Math.round(r.distance ?? 0),
    platform: r.platform ? String(r.platform) : "—",
    isQuotaJunction: (r.haltMinutes ?? 0) >= 5 || idx === 0 || idx === route.length - 1,
    isFrom: idx === fromIdx,
    isTo: idx === toIdx,
    inSegment: fromIdx >= 0 && toIdx >= 0 && idx >= fromIdx && idx <= toIdx,
  }));
}

function nextRunningDatesList(startDate: string, runsDays: number[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < 21 && out.length < 6; i++) {
    const d = addDaysISO(startDate, i);
    if (runsDays.includes(dayOfWeekISO(d))) out.push(d);
  }
  return out;
}

/* ---------------------------------------------------------------------------
   1) Live Between-Stations Search
--------------------------------------------------------------------------- */

export async function searchLiveTrains(params: {
  from: string;
  to: string;
  date: string;
  quota: FullQuota;
  filterMode: "all" | "date";
}): Promise<TrainSearchResponse> {
  const from = params.from.trim().toUpperCase();
  const to = params.to.trim().toUpperCase();
  const { date, quota, filterMode } = params;

  if (!hasLiveApiKeys()) {
    const demo = searchCatalogTrains(params);
    return {
      ...demo,
      dataSource: "demo",
      sourceSummary: "Demo catalogue (no API keys configured)",
    };
  }

  // Primary: RailRadar (fast ~47ms)
  const rr = await railRadarBetween(from, to);

  interface RawTrainItem {
    trainNo: string;
    trainName: string;
    type: TrainType;
    fromCode: string;
    fromName: string;
    toCode: string;
    toName: string;
    departTime: string;
    arriveTime: string;
    arriveDayOffset: number;
    durationMin: number;
    distanceKm: number;
    stopsCount: number;
    runsDays: number[];
    classes?: string[];
  }

  let rawTrains: RawTrainItem[] = [];
  let sourceName = "RailRadar";

  if (rr && rr.trains.length > 0) {
    rawTrains = rr.trains.map((t) => {
      const dep = (t.from.departure ?? "00:00").slice(0, 5);
      const arr = (t.to.arrival ?? "00:00").slice(0, 5);
      return {
        trainNo: t.train.number,
        trainName: t.train.name,
        type: normalizeTrainType(t.train.type),
        fromCode: t.from.code,
        fromName: t.from.name || rr.from.name || from,
        toCode: t.to.code,
        toName: t.to.name || rr.to.name || to,
        departTime: dep,
        arriveTime: arr,
        arriveDayOffset: computeDayOffsetFromPair(t.from.day, t.to.day, dep, arr),
        durationMin: Math.max(10, Math.round(t.duration ?? 60)),
        distanceKm: Math.max(1, Math.round(t.distance ?? 100)),
        stopsCount: Math.max(0, t.totalHaltsBetween ?? 0),
        runsDays: parseRunDays(t.train.runDays),
      };
    });
  } else {
    // Backup: irctc.dev /trains/search
    const ir = await irctcSearchTrains(from, to, date);
    if (ir && ir.length > 0) {
      sourceName = "irctc.dev";
      rawTrains = ir.map((t) => {
        const dep = (t.departure ?? "00:00").slice(0, 5);
        const arr = (t.arrival ?? "00:00").slice(0, 5);
        return {
          trainNo: t.trainNo,
          trainName: t.trainName,
          type: normalizeTrainType(t.trainType),
          fromCode: t.fromStation,
          fromName: t.fromStationName || from,
          toCode: t.toStation,
          toName: t.toStationName || to,
          departTime: dep,
          arriveTime: arr,
          arriveDayOffset: computeDayOffsetFromPair(
            t.fromStationDayOffset,
            t.toStationDayOffset,
            dep,
            arr
          ),
          durationMin: Math.max(10, Math.round(t.durationMin ?? 60)),
          distanceKm: Math.max(1, Math.round(Number(t.distance) || 100)),
          stopsCount: Math.max(0, t.halts ?? 0),
          runsDays: parseRunDays(t.runningDays),
          classes: t.classes,
        };
      });
    }
  }

  if (rawTrains.length === 0) {
    // Both APIs returned empty or failed — check if RailRadar genuinely responded with 0 trains
    if (rr && rr.trains.length === 0) {
      return {
        from,
        fromName: rr.from.name || from,
        to,
        toName: rr.to.name || to,
        date,
        dayName: DAY_NAMES[dayOfWeekISO(date)],
        quota,
        filterMode,
        totalFound: 0,
        runningOnDateCount: 0,
        trains: [],
        dataSource: "live",
        sourceSummary: "Live RailRadar API (0 direct trains found)",
        note: "Live API returned no direct trains for this pair.",
      };
    }
    const demo = searchCatalogTrains(params);
    return {
      ...demo,
      dataSource: "demo",
      sourceSummary: "Fallback demo data (live APIs unreachable)",
    };
  }

  // Deduplicate by trainNo (some upstream corridors list return/duplicate entries)
  const dedupedMap = new Map<string, RawTrainItem>();
  for (const t of rawTrains) {
    if (!dedupedMap.has(t.trainNo)) dedupedMap.set(t.trainNo, t);
  }
  rawTrains = [...dedupedMap.values()];
  rawTrains.sort((a, b) => a.departTime.localeCompare(b.departTime));

  const selectedDay = dayOfWeekISO(date);
  const filtered =
    filterMode === "date"
      ? rawTrains.filter((t) => t.runsDays.includes(selectedDay))
      : rawTrains;

  // Smart quota-saving enrichment (irctc.dev free tier allows 10 req/min):
  // Fetch real official fares for the first 4 running trains (cached 12h),
  // and fetch live availability on-demand when the user taps any train card.
  const fareTargets = filtered.filter((t) => t.runsDays.includes(selectedDay)).slice(0, 4);
  const fareMap = new Map<string, IrctcFareResponse>();
  const availMap = new Map<string, Map<FullTravelClass, IrctcAvailabilityResponse>>();

  await Promise.allSettled(
    fareTargets.map(async (t) => {
      const f = await irctcFares(t.trainNo, from, to, quota);
      if (f) fareMap.set(t.trainNo, f);
    })
  );

  let anyLiveFare = false;
  const entries: TrainSearchEntry[] = filtered.map((t) => {
    const runsOnSelectedDate = t.runsDays.includes(selectedDay);
    const fareResp = fareMap.get(t.trainNo) ?? null;
    if (fareResp?.fares?.length) anyLiveFare = true;
    const availByClass = availMap.get(t.trainNo) ?? new Map<FullTravelClass, IrctcAvailabilityResponse>();

    const classes = buildClassFaresFromLive({
      type: t.type,
      distanceKm: t.distanceKm,
      date,
      runsOnDate: runsOnSelectedDate,
      quota,
      fareResp,
      availByClass,
      knownClasses: t.classes,
    });

    const primaryClass = classes.find((c) => c.code === "SL")?.code ?? classes[0]?.code ?? "SL";
    const cheapestFare = classes.length ? Math.min(...classes.map((c) => c.totalFare)) : 0;

    return {
      trainNo: t.trainNo,
      trainName: t.trainName,
      type: t.type,
      from: t.fromCode,
      fromName: t.fromName,
      to: t.toCode,
      toName: t.toName,
      originCode: t.fromCode,
      originName: t.fromName,
      destCode: t.toCode,
      destName: t.toName,
      departTime: t.departTime,
      departTime12: fmtTime12(t.departTime),
      departDayOffset: 0,
      arriveTime: t.arriveTime,
      arriveTime12: fmtTime12(t.arriveTime),
      arriveDayOffset: t.arriveDayOffset,
      durationMin: t.durationMin,
      distanceKm: t.distanceKm,
      stopsCount: t.stopsCount,
      runsDays: t.runsDays,
      runsOnSelectedDate,
      nextRunningDates: nextRunningDatesList(date, t.runsDays),
      dateAvailability: buildDateStrip({
        date,
        runsDays: t.runsDays,
        primaryClass,
        liveAvail: availByClass.get(primaryClass),
      }),
      quota,
      classes,
      cheapestFare,
      chart: buildChartForLive(t.type, t.departTime, date, runsOnSelectedDate),
      avgPunctualityPct: t.type === "Vande Bharat" ? 96 : t.type === "Rajdhani" ? 92 : t.type === "SF Express" ? 84 : 78,
      schedule: [
        {
          code: t.fromCode,
          name: t.fromName,
          arrTime: null,
          depTime: fmtTime12(t.departTime),
          arrDayOffset: 0,
          depDayOffset: 0,
          haltMin: 0,
          km: 0,
          platform: "—",
          isQuotaJunction: true,
          isFrom: true,
          isTo: false,
          inSegment: true,
        },
        {
          code: t.toCode,
          name: t.toName,
          arrTime: fmtTime12(t.arriveTime),
          depTime: null,
          arrDayOffset: t.arriveDayOffset,
          depDayOffset: t.arriveDayOffset,
          haltMin: 0,
          km: t.distanceKm,
          platform: "—",
          isQuotaJunction: true,
          isFrom: false,
          isTo: true,
          inSegment: true,
        },
      ],
      splitCheckSupported: t.stopsCount >= 1,
      dataSource: fareResp ? "live" : "mixed",
      liveFareLoaded: Boolean(fareResp?.fares?.length),
      liveAvailabilityLoaded: availByClass.size > 0,
      liveScheduleLoaded: false,
    };
  });

  const fromName = rawTrains[0]?.fromName ?? from;
  const toName = rawTrains[0]?.toName ?? to;

  return {
    from,
    fromName,
    to,
    toName,
    date,
    dayName: DAY_NAMES[selectedDay],
    quota,
    filterMode,
    totalFound: entries.length,
    runningOnDateCount: rawTrains.filter((t) => t.runsDays.includes(selectedDay)).length,
    trains: entries,
    dataSource: anyLiveFare ? "live" : "mixed",
    sourceSummary: anyLiveFare
      ? `LIVE: ${sourceName} schedules + irctc.dev official fares & availability`
      : `LIVE: ${sourceName} schedules (tap any train for live IRCTC fare & seats)`,
    note: `Live train schedules fetched from ${sourceName} & official fares/seat availability from irctc.dev (cached briefly to protect your API quota). Tap any train to load all classes' live 14-day availability, full route & coach position.`,
  };
}

/* ---------------------------------------------------------------------------
   2) On-demand Live Details for a Single Train (Schedule + All Fares + All Avail)
--------------------------------------------------------------------------- */

export async function fetchLiveTrainDetails(opts: {
  trainNo: string;
  from: string;
  to: string;
  date: string;
  quota: FullQuota;
  fallbackTrain?: Partial<TrainSearchEntry>;
}): Promise<{
  ok: true;
  schedule: ScheduleStopView[];
  coachComposition?: string;
  originCode?: string;
  originName?: string;
  destCode?: string;
  destName?: string;
  distanceKm?: number;
  classes: ClassFareDetail[];
  dateAvailability: DateAvailabilitySlot[];
  liveFareLoaded: boolean;
  liveAvailabilityLoaded: boolean;
  liveScheduleLoaded: boolean;
} | null> {
  const { trainNo, from, to, date, quota } = opts;

  const [detail, fareResp] = await Promise.all([
    railRadarSchedule(trainNo),
    irctcFares(trainNo, from, to, quota),
  ]);

  if (!detail && !fareResp) return null;

  const trainType = normalizeTrainType(detail?.train?.type ?? opts.fallbackTrain?.type);
  const runsDays = parseRunDays(detail?.train?.runDays);
  const selectedDay = dayOfWeekISO(date);
  const runsOnDate = runsDays.includes(selectedDay);

  const schedule = detail ? mapScheduleFromRailRadar(detail, from, to) : [];
  const fromStop = schedule.find((s) => s.isFrom);
  const toStop = schedule.find((s) => s.isTo);
  const segDist =
    fromStop && toStop && toStop.km > fromStop.km
      ? toStop.km - fromStop.km
      : fareResp?.distanceKm ?? opts.fallbackTrain?.distanceKm ?? 178;

  // Determine exact classes to fetch live availability for
  const clsSet = new Set<FullTravelClass>();
  for (const f of fareResp?.fares ?? []) {
    const c = f.class.toUpperCase();
    if (isValidClassCode(c)) clsSet.add(c);
  }
  for (const c of detail?.train?.availableClasses ?? detail?.train?.classes ?? []) {
    const u = c.toUpperCase();
    if (isValidClassCode(u)) clsSet.add(u);
  }
  // Prioritize SL, 3A, 2A (max 3 live availability calls per tap to respect 10 req/min limit)
  const prioritized = ["SL", "3A", "2A", "3E", "CC", "1A", "2S", "EC"] as FullTravelClass[];
  const classesToCheck = prioritized.filter((c) => clsSet.has(c)).slice(0, 3);

  const availByClass = new Map<FullTravelClass, IrctcAvailabilityResponse>();
  await Promise.allSettled(
    classesToCheck.map(async (clsCode) => {
      const a = await irctcAvailability(trainNo, from, to, date, clsCode, quota);
      if (a) availByClass.set(clsCode, a);
    })
  );

  const classes = buildClassFaresFromLive({
    type: trainType,
    distanceKm: segDist,
    date,
    runsOnDate,
    quota,
    fareResp,
    availByClass,
    knownClasses: detail?.train?.availableClasses ?? detail?.train?.classes,
  });

  const primaryClass = classes.find((c) => c.code === "SL")?.code ?? classes[0]?.code ?? "SL";

  return {
    ok: true,
    schedule,
    coachComposition: detail?.train?.coachPosition ?? undefined,
    originCode: detail?.train?.source?.code,
    originName: detail?.train?.source?.name,
    destCode: detail?.train?.destination?.code,
    destName: detail?.train?.destination?.name,
    distanceKm: segDist,
    classes,
    dateAvailability: buildDateStrip({
      date,
      runsDays,
      primaryClass,
      liveAvail: availByClass.get(primaryClass),
    }),
    liveFareLoaded: Boolean(fareResp?.fares?.length),
    liveAvailabilityLoaded: availByClass.size > 0,
    liveScheduleLoaded: Boolean(detail?.route?.length),
  };
}
