import { stationByCode } from "@/data/stations";
import { addDaysISO, dayOffset, toHM } from "@/lib/format";
import {
  CLASS_DISPLAY_ORDER,
  CLASS_META,
  DAY_NAMES,
  type ChartType,
  type FullQuota,
  type FullTravelClass,
  type TrainType,
} from "@/lib/rail-rules";
import type { Availability } from "@/lib/types";

/* ---------------------------------------------------------------------------
   Train catalogue, fare calculator, chart status engine, and search logic.
   All station-to-station sub-pairs along any train's route are searchable.
   Fares follow realistic Indian Railways distance slabs + charges + GST.
--------------------------------------------------------------------------- */

export interface CatalogStop {
  code: string;
  arrMin?: number; // minutes from origin-day 00:00
  depMin?: number;
  haltMin: number;
  km: number; // cumulative distance from origin
  platform?: string;
  quota?: boolean; // major quota/charting junction
}

export interface CatalogTrain {
  trainNo: string;
  trainName: string;
  type: TrainType;
  originRunsDays: number[]; // 0 = Sun, 1 = Mon, ... 6 = Sat (at origin station)
  classes: FullTravelClass[];
  quotas: FullQuota[];
  chartType: ChartType;
  pantry: boolean;
  eCatering: boolean;
  dynamicPricing: boolean;
  cateringChargeAC?: number;
  cateringChargeNonAC?: number;
  avgPunctualityPct: number;
  coachComposition?: string;
  stops: CatalogStop[];
}

export interface ClassFareDetail {
  code: FullTravelClass;
  name: string;
  shortName: string;
  isAC: boolean;
  baseFare: number;
  reservationCharge: number;
  superfastCharge: number;
  cateringCharge: number;
  dynamicCharge: number;
  tatkalCharge: number;
  gst: number;
  /** Standard IRCTC e-ticket fare (excluding payment gateway / convenience fee) */
  totalFare: number;
  /** IRCTC convenience fee + 18% GST for UPI/BHIM */
  convenienceFeeUPI: number;
  /** IRCTC convenience fee + 18% GST for Card/NetBanking */
  convenienceFeeCard: number;
  totalWithUPI: number;
  totalWithCard: number;
  insuranceFee: number;
  status: Availability;
  count?: number;
  rawStatus?: string;
  currentBooking?: boolean;
  isLiveFare?: boolean;
  isLiveAvailability?: boolean;
  confirmChancePct: number;
  berthLayout: string;
  tatkalOpen: string;
}

export interface DateAvailabilitySlot {
  date: string; // YYYY-MM-DD
  dayShort: string; // Sun, Mon...
  dayNum: number; // 1..31
  monthShort: string;
  runs: boolean;
  status: Availability | "NOT_RUN";
  count?: number;
  rawStatus?: string;
  primaryClass: FullTravelClass;
}

export interface TrainChartInfo {
  type: ChartType;
  firstChartTime: string;
  firstChartRule: string;
  secondChartTime: string;
  secondChartRule: string;
  currentBookingOpen: boolean;
  chartStatusForDate: "NOT_PREPARED" | "FIRST_CHART_PREPARED" | "FINAL_CHART_PREPARED" | "NOT_RUNNING";
  chartStatusLabel: string;
  autoUpgradeEligible: boolean;
  pantryAvailable: boolean;
  eCateringAvailable: boolean;
  dynamicPricing: boolean;
}

export interface ScheduleStopView {
  code: string;
  name: string;
  arrTime: string | null;
  depTime: string | null;
  arrDayOffset: number;
  depDayOffset: number;
  haltMin: number;
  km: number;
  platform: string;
  isQuotaJunction: boolean;
  isFrom: boolean;
  isTo: boolean;
  inSegment: boolean;
}

export interface TrainSearchEntry {
  trainNo: string;
  trainName: string;
  type: TrainType;
  from: string;
  fromName: string;
  to: string;
  toName: string;
  originCode: string;
  originName: string;
  destCode: string;
  destName: string;
  departTime: string; // 24h HH:MM
  departTime12: string; // e.g. 12:20 AM
  departDayOffset: number; // relative to selected boarding date (always 0)
  arriveTime: string;
  arriveTime12: string;
  arriveDayOffset: number; // 0 = same day, 1 = next day, etc.
  durationMin: number;
  distanceKm: number;
  stopsCount: number; // intermediate stops between from & to
  runsDays: number[]; // 0..6 at the boarding station
  runsOnSelectedDate: boolean;
  nextRunningDates: string[]; // next 6 dates the train runs
  dateAvailability: DateAvailabilitySlot[]; // next 7 days strip
  quota: FullQuota;
  classes: ClassFareDetail[];
  cheapestFare: number;
  chart: TrainChartInfo;
  avgPunctualityPct: number;
  coachComposition?: string;
  schedule: ScheduleStopView[];
  /** Whether the existing split-ticket mock/agent covers this corridor */
  splitCheckSupported: boolean;
  dataSource: "live" | "mixed" | "demo";
  liveFareLoaded?: boolean;
  liveAvailabilityLoaded?: boolean;
  liveScheduleLoaded?: boolean;
}

export interface TrainSearchResponse {
  from: string;
  fromName: string;
  to: string;
  toName: string;
  date: string;
  dayName: string;
  quota: FullQuota;
  filterMode: "date" | "all";
  totalFound: number;
  runningOnDateCount: number;
  trains: TrainSearchEntry[];
  popularAlternatives?: { from: string; to: string; label: string }[];
  dataSource?: "live" | "mixed" | "demo";
  sourceSummary?: string;
  note: string;
}

/* ---------------------------------------------------------------------------
   Indian Railways Train Roster
   Includes exact trains from PPI ↔ JBP (matching real timings/days) + major
   national corridors so users can search across MP, MH, DL, WB, KA, BR, UP.
--------------------------------------------------------------------------- */

export const TRAIN_CATALOG: CatalogTrain[] = [
  /* ---- PPI ↔ JBP / LTT ↔ JYG / BPL ↔ REWA corridor ---- */
  {
    trainNo: "11061",
    trainName: "Pawan Express",
    type: "Mail/Express",
    originRunsDays: [0, 1, 2, 3, 4, 5, 6],
    classes: ["2S", "SL", "3E", "3A", "2A", "1A"],
    quotas: ["GN", "LD", "TQ", "SS", "PT"],
    chartType: "STANDARD_2STAGE",
    pantry: true,
    eCatering: true,
    dynamicPricing: false,
    avgPunctualityPct: 78,
    coachComposition: "ENG-SLR-GEN-GEN-S1-S7-PC-M1-B1-B4-A1-A2-H1-GEN-EOG",
    stops: [
      { code: "LTT", depMin: 690, haltMin: 0, km: 0, platform: "4", quota: true },
      { code: "KYN", arrMin: 727, depMin: 730, haltMin: 3, km: 38, platform: "4", quota: true },
      { code: "NK", arrMin: 895, depMin: 900, haltMin: 5, km: 171, platform: "2", quota: true },
      { code: "BSL", arrMin: 1090, depMin: 1095, haltMin: 5, km: 428, platform: "3", quota: true },
      { code: "KNW", arrMin: 1210, depMin: 1213, haltMin: 3, km: 551, platform: "2", quota: true },
      { code: "HD", arrMin: 1280, depMin: 1282, haltMin: 2, km: 659, platform: "1" },
      { code: "ET", arrMin: 1385, depMin: 1395, haltMin: 10, km: 735, platform: "2", quota: true },
      { code: "SGP", arrMin: 1435, depMin: 1437, haltMin: 2, km: 784, platform: "1" },
      { code: "PPI", arrMin: 1458, depMin: 1460, haltMin: 2, km: 802, platform: "1", quota: true }, // Day+1 00:20
      { code: "BRR", arrMin: 1478, depMin: 1480, haltMin: 2, km: 821, platform: "1" },
      { code: "GDYA", arrMin: 1498, depMin: 1500, haltMin: 2, km: 851, platform: "1" },
      { code: "KYE", arrMin: 1525, depMin: 1527, haltMin: 2, km: 881, platform: "1" },
      { code: "NU", arrMin: 1543, depMin: 1545, haltMin: 2, km: 896, platform: "1" },
      { code: "SRID", arrMin: 1568, depMin: 1570, haltMin: 2, km: 926, platform: "1" },
      { code: "MML", arrMin: 1590, depMin: 1592, haltMin: 2, km: 976, platform: "1" },
      { code: "JBP", arrMin: 1600, depMin: 1610, haltMin: 10, km: 980, platform: "1", quota: true }, // Day+1 02:40 (2h20m from PPI)
      { code: "KTE", arrMin: 1690, depMin: 1695, haltMin: 5, km: 1071, platform: "3", quota: true },
      { code: "MYR", arrMin: 1750, depMin: 1752, haltMin: 2, km: 1134, platform: "1" },
      { code: "STA", arrMin: 1785, depMin: 1790, haltMin: 5, km: 1169, platform: "2", quota: true },
      { code: "MKP", arrMin: 1875, depMin: 1880, haltMin: 5, km: 1246, platform: "1" },
      { code: "PRYJ", arrMin: 1995, depMin: 2015, haltMin: 20, km: 1347, platform: "4", quota: true },
      { code: "BSB", arrMin: 2150, depMin: 2160, haltMin: 10, km: 1471, platform: "5", quota: true },
      { code: "DDU", arrMin: 2225, depMin: 2235, haltMin: 10, km: 1490, platform: "2", quota: true },
      { code: "PNBE", arrMin: 2450, depMin: 2460, haltMin: 10, km: 1702, platform: "3", quota: true },
      { code: "MFP", arrMin: 2630, depMin: 2635, haltMin: 5, km: 1805, platform: "2", quota: true },
      { code: "DBG", arrMin: 2740, depMin: 2745, haltMin: 5, km: 1894, platform: "1", quota: true },
      { code: "JYG", arrMin: 2860, haltMin: 0, km: 1962, platform: "1", quota: true },
    ],
  },
  {
    trainNo: "11031",
    trainName: "Alipurduar Amrit Bharat Express",
    type: "Amrit Bharat",
    originRunsDays: [1], // Leaves origin Mon -> arrives PPI Tue 00:46 (matches screenshot "T")
    classes: ["2S", "SL"],
    quotas: ["GN", "LD", "TQ", "SS"],
    chartType: "STANDARD_2STAGE",
    pantry: true,
    eCatering: true,
    dynamicPricing: false,
    avgPunctualityPct: 84,
    coachComposition: "ENG-SLR-GEN-GEN-GEN-S1-S12-PC-GEN-GEN-GEN-ENG (Push-Pull)",
    stops: [
      { code: "PUNE", depMin: 540, haltMin: 0, km: 0, platform: "2", quota: true },
      { code: "LNL", arrMin: 605, depMin: 607, haltMin: 2, km: 64, platform: "1" },
      { code: "KYN", arrMin: 710, depMin: 715, haltMin: 5, km: 139, platform: "4", quota: true },
      { code: "NK", arrMin: 895, depMin: 900, haltMin: 5, km: 272, platform: "2", quota: true },
      { code: "BSL", arrMin: 1110, depMin: 1115, haltMin: 5, km: 529, platform: "3", quota: true },
      { code: "ET", arrMin: 1410, depMin: 1420, haltMin: 10, km: 836, platform: "3", quota: true },
      { code: "PPI", arrMin: 1484, depMin: 1486, haltMin: 2, km: 903, platform: "1", quota: true }, // Tue 00:46
      { code: "GDYA", arrMin: 1525, depMin: 1527, haltMin: 2, km: 952, platform: "1" },
      { code: "NU", arrMin: 1568, depMin: 1570, haltMin: 2, km: 997, platform: "1" },
      { code: "JBP", arrMin: 1630, depMin: 1640, haltMin: 10, km: 1081, platform: "4", quota: true }, // Tue 03:10 (2h24m)
      { code: "KTE", arrMin: 1720, depMin: 1725, haltMin: 5, km: 1172, platform: "2", quota: true },
      { code: "STA", arrMin: 1815, depMin: 1820, haltMin: 5, km: 1270, platform: "1", quota: true },
      { code: "PRYJ", arrMin: 2015, depMin: 2025, haltMin: 10, km: 1448, platform: "5", quota: true },
      { code: "DDU", arrMin: 2180, depMin: 2190, haltMin: 10, km: 1599, platform: "3", quota: true },
      { code: "PNBE", arrMin: 2380, depMin: 2390, haltMin: 10, km: 1811, platform: "2", quota: true },
      { code: "KNE", arrMin: 2810, depMin: 2815, haltMin: 5, km: 2201, platform: "1", quota: true },
      { code: "NJP", arrMin: 2925, depMin: 2935, haltMin: 10, km: 2289, platform: "2", quota: true },
      { code: "APDJ", arrMin: 3120, haltMin: 0, km: 2436, platform: "1", quota: true },
    ],
  },
  {
    trainNo: "18233",
    trainName: "Narmada Express",
    type: "Mail/Express",
    originRunsDays: [0, 1, 2, 3, 4, 5, 6],
    classes: ["2S", "SL", "3E", "3A", "2A", "1A"],
    quotas: ["GN", "LD", "TQ", "SS"],
    chartType: "STANDARD_2STAGE",
    pantry: false,
    eCatering: true,
    dynamicPricing: false,
    avgPunctualityPct: 74,
    coachComposition: "ENG-SLR-GEN-S1-S8-B1-B4-A1-A2-H1-GEN-SLR",
    stops: [
      { code: "INDB", depMin: 960, haltMin: 0, km: 0, platform: "4", quota: true },
      { code: "UJN", arrMin: 1025, depMin: 1040, haltMin: 15, km: 79, platform: "1", quota: true },
      { code: "BPL", arrMin: 1255, depMin: 1265, haltMin: 10, km: 263, platform: "2", quota: true },
      { code: "RKMP", arrMin: 1277, depMin: 1280, haltMin: 3, km: 269, platform: "3", quota: true },
      { code: "HBD", arrMin: 1335, depMin: 1337, haltMin: 2, km: 336, platform: "1" },
      { code: "ET", arrMin: 1390, depMin: 1405, haltMin: 15, km: 355, platform: "1", quota: true },
      { code: "SGP", arrMin: 1480, depMin: 1482, haltMin: 2, km: 404, platform: "1" },
      { code: "PPI", arrMin: 1513, depMin: 1515, haltMin: 2, km: 422, platform: "1", quota: true }, // Day+1 01:15
      { code: "BRR", arrMin: 1538, depMin: 1540, haltMin: 2, km: 441, platform: "1" },
      { code: "GDYA", arrMin: 1562, depMin: 1564, haltMin: 2, km: 471, platform: "1" },
      { code: "KYE", arrMin: 1595, depMin: 1597, haltMin: 2, km: 501, platform: "1" },
      { code: "NU", arrMin: 1618, depMin: 1620, haltMin: 2, km: 516, platform: "1" },
      { code: "SRID", arrMin: 1645, depMin: 1647, haltMin: 2, km: 546, platform: "1" },
      { code: "MML", arrMin: 1672, depMin: 1674, haltMin: 2, km: 596, platform: "2" },
      { code: "JBP", arrMin: 1685, depMin: 1700, haltMin: 15, km: 600, platform: "6", quota: true }, // Day+1 04:05 (2h50m)
      { code: "KTE", arrMin: 1790, haltMin: 0, km: 691, platform: "4", quota: true },
    ],
  },
  {
    trainNo: "15590",
    trainName: "Muzaffarpur AC Express",
    type: "AC Express",
    originRunsDays: [1], // Tue at PPI 01:30
    classes: ["3E", "3A", "2A", "1A"],
    quotas: ["GN", "LD", "TQ", "SS"],
    chartType: "STANDARD_2STAGE",
    pantry: true,
    eCatering: true,
    dynamicPricing: false,
    avgPunctualityPct: 81,
    coachComposition: "ENG-EOG-M1-M2-B1-B8-A1-A3-H1-PC-EOG (All-AC)",
    stops: [
      { code: "LTT", depMin: 675, haltMin: 0, km: 0, platform: "3", quota: true },
      { code: "KYN", arrMin: 718, depMin: 722, haltMin: 4, km: 38, platform: "4", quota: true },
      { code: "NK", arrMin: 890, depMin: 895, haltMin: 5, km: 171, platform: "1", quota: true },
      { code: "BSL", arrMin: 1120, depMin: 1125, haltMin: 5, km: 428, platform: "3", quota: true },
      { code: "ET", arrMin: 1455, depMin: 1465, haltMin: 10, km: 735, platform: "2", quota: true },
      { code: "PPI", arrMin: 1528, depMin: 1530, haltMin: 2, km: 802, platform: "1", quota: true }, // Tue 01:30
      { code: "GDYA", arrMin: 1580, depMin: 1582, haltMin: 2, km: 851, platform: "1" },
      { code: "NU", arrMin: 1630, depMin: 1632, haltMin: 2, km: 896, platform: "1" },
      { code: "JBP", arrMin: 1720, depMin: 1730, haltMin: 10, km: 980, platform: "2", quota: true }, // Tue 04:40 (3h10m)
      { code: "KTE", arrMin: 1815, depMin: 1820, haltMin: 5, km: 1071, platform: "3", quota: true },
      { code: "STA", arrMin: 1905, depMin: 1910, haltMin: 5, km: 1169, platform: "1", quota: true },
      { code: "PRYJ", arrMin: 2110, depMin: 2125, haltMin: 15, km: 1347, platform: "3", quota: true },
      { code: "DDU", arrMin: 2295, depMin: 2305, haltMin: 10, km: 1490, platform: "4", quota: true },
      { code: "PNBE", arrMin: 2495, depMin: 2505, haltMin: 10, km: 1702, platform: "1", quota: true },
      { code: "MFP", arrMin: 2680, haltMin: 0, km: 1805, platform: "1", quota: true },
    ],
  },
  {
    trainNo: "22145",
    trainName: "Bhopal - Rewa SF Express",
    type: "SF Express",
    originRunsDays: [0, 1, 2, 3, 4, 5, 6],
    classes: ["2S", "SL", "3E", "3A", "2A", "1A"],
    quotas: ["GN", "LD", "TQ", "SS", "PT"],
    chartType: "STANDARD_2STAGE",
    pantry: false,
    eCatering: true,
    dynamicPricing: false,
    avgPunctualityPct: 89,
    coachComposition: "ENG-SLR-GEN-S1-S7-M1-B1-B5-A1-A2-H1-EOG",
    stops: [
      { code: "RKMP", depMin: 1350, haltMin: 0, km: 0, platform: "1", quota: true }, // 22:30
      { code: "BPL", arrMin: 1362, depMin: 1365, haltMin: 3, km: 6, platform: "2", quota: true },
      { code: "HBD", arrMin: 1425, depMin: 1427, haltMin: 2, km: 73, platform: "1" },
      { code: "ET", arrMin: 1465, depMin: 1475, haltMin: 10, km: 92, platform: "2", quota: true },
      { code: "PPI", arrMin: 1548, depMin: 1550, haltMin: 2, km: 159, platform: "1", quota: true }, // Day+1 01:50
      { code: "GDYA", arrMin: 1590, depMin: 1592, haltMin: 2, km: 208, platform: "1" },
      { code: "NU", arrMin: 1630, depMin: 1632, haltMin: 2, km: 253, platform: "1" },
      { code: "MML", arrMin: 1695, depMin: 1697, haltMin: 2, km: 333, platform: "2" },
      { code: "JBP", arrMin: 1710, depMin: 1720, haltMin: 10, km: 337, platform: "6", quota: true }, // Day+1 04:30 (2h40m)
      { code: "KTE", arrMin: 1795, depMin: 1800, haltMin: 5, km: 428, platform: "3", quota: true },
      { code: "MYR", arrMin: 1852, depMin: 1854, haltMin: 2, km: 491, platform: "1" },
      { code: "STA", arrMin: 1885, depMin: 1895, haltMin: 10, km: 526, platform: "1", quota: true },
      { code: "REWA", arrMin: 1965, haltMin: 0, km: 576, platform: "1", quota: true },
    ],
  },
  {
    trainNo: "22187",
    trainName: "Rani Kamalapati - JBP Intercity SF",
    type: "Intercity",
    originRunsDays: [0, 1, 2, 3, 4, 5, 6],
    classes: ["2S", "CC", "EC"],
    quotas: ["GN", "LD", "TQ", "SS"],
    chartType: "CHAIR_CAR",
    pantry: false,
    eCatering: true,
    dynamicPricing: false,
    avgPunctualityPct: 92,
    coachComposition: "ENG-DL1-D1-D10-C1-C3-E1-SLR (Daytime Chair Car)",
    stops: [
      { code: "RKMP", depMin: 310, haltMin: 0, km: 0, platform: "4", quota: true }, // 05:10
      { code: "HBD", arrMin: 365, depMin: 367, haltMin: 2, km: 67, platform: "1" },
      { code: "ET", arrMin: 390, depMin: 395, haltMin: 5, km: 86, platform: "1", quota: true },
      { code: "SGP", arrMin: 432, depMin: 434, haltMin: 2, km: 135, platform: "1" },
      { code: "PPI", arrMin: 451, depMin: 453, haltMin: 2, km: 153, platform: "1", quota: true }, // 07:33
      { code: "GDYA", arrMin: 488, depMin: 490, haltMin: 2, km: 202, platform: "1" },
      { code: "KYE", arrMin: 515, depMin: 517, haltMin: 2, km: 232, platform: "1" },
      { code: "NU", arrMin: 530, depMin: 532, haltMin: 2, km: 247, platform: "1" },
      { code: "SRID", arrMin: 556, depMin: 558, haltMin: 2, km: 277, platform: "1" },
      { code: "MML", arrMin: 590, depMin: 592, haltMin: 2, km: 327, platform: "1" },
      { code: "JBP", arrMin: 615, haltMin: 0, km: 331, platform: "1", quota: true }, // 10:15 (2h42m)
    ],
  },
  {
    trainNo: "12141",
    trainName: "Patliputra SF Express",
    type: "SF Express",
    originRunsDays: [0, 1, 2, 3, 4, 5, 6],
    classes: ["2S", "SL", "3E", "3A", "2A", "1A"],
    quotas: ["GN", "LD", "TQ", "SS", "PT"],
    chartType: "STANDARD_2STAGE",
    pantry: true,
    eCatering: true,
    dynamicPricing: false,
    avgPunctualityPct: 86,
    coachComposition: "ENG-EOG-S1-S8-PC-M1-B1-B5-A1-A2-H1-EOG",
    stops: [
      { code: "LTT", depMin: 1415, haltMin: 0, km: 0, platform: "1", quota: true },
      { code: "KYN", arrMin: 1455, depMin: 1460, haltMin: 5, km: 38, platform: "4", quota: true },
      { code: "NK", arrMin: 1620, depMin: 1625, haltMin: 5, km: 171, platform: "2", quota: true },
      { code: "BSL", arrMin: 1815, depMin: 1820, haltMin: 5, km: 428, platform: "3", quota: true },
      { code: "ET", arrMin: 2115, depMin: 2125, haltMin: 10, km: 735, platform: "2", quota: true },
      { code: "PPI", arrMin: 2178, depMin: 2180, haltMin: 2, km: 802, platform: "1", quota: true }, // Day+1 12:20
      { code: "NU", arrMin: 2258, depMin: 2260, haltMin: 2, km: 896, platform: "1" },
      { code: "JBP", arrMin: 2330, depMin: 2340, haltMin: 10, km: 980, platform: "6", quota: true }, // Day+1 14:50
      { code: "KTE", arrMin: 2420, depMin: 2425, haltMin: 5, km: 1071, platform: "2", quota: true },
      { code: "STA", arrMin: 2510, depMin: 2515, haltMin: 5, km: 1169, platform: "1", quota: true },
      { code: "PRYJ", arrMin: 2710, depMin: 2720, haltMin: 10, km: 1347, platform: "4", quota: true },
      { code: "DDU", arrMin: 2880, depMin: 2890, haltMin: 10, km: 1490, platform: "3", quota: true },
      { code: "PNBE", arrMin: 3090, haltMin: 0, km: 1702, platform: "2", quota: true },
    ],
  },
  {
    trainNo: "12167",
    trainName: "LTT - Banaras SF Express",
    type: "SF Express",
    originRunsDays: [0, 1, 2, 3, 4, 5, 6],
    classes: ["2S", "SL", "3A", "2A", "1A"],
    quotas: ["GN", "LD", "TQ", "SS"],
    chartType: "STANDARD_2STAGE",
    pantry: true,
    eCatering: true,
    dynamicPricing: false,
    avgPunctualityPct: 83,
    stops: [
      { code: "LTT", depMin: 1365, haltMin: 0, km: 0, platform: "2", quota: true },
      { code: "KYN", arrMin: 1405, depMin: 1410, haltMin: 5, km: 38, platform: "4", quota: true },
      { code: "BSL", arrMin: 1785, depMin: 1790, haltMin: 5, km: 428, platform: "3", quota: true },
      { code: "ET", arrMin: 2180, depMin: 2190, haltMin: 10, km: 735, platform: "2", quota: true },
      { code: "PPI", arrMin: 2248, depMin: 2250, haltMin: 2, km: 802, platform: "1", quota: true }, // 13:30
      { code: "NU", arrMin: 2328, depMin: 2330, haltMin: 2, km: 896, platform: "1" },
      { code: "JBP", arrMin: 2400, depMin: 2410, haltMin: 10, km: 980, platform: "1", quota: true }, // 16:00
      { code: "KTE", arrMin: 2490, depMin: 2495, haltMin: 5, km: 1071, platform: "2", quota: true },
      { code: "STA", arrMin: 2575, depMin: 2580, haltMin: 5, km: 1169, platform: "1", quota: true },
      { code: "PRYJ", arrMin: 2775, depMin: 2790, haltMin: 15, km: 1347, platform: "4", quota: true },
      { code: "BSB", arrMin: 2940, haltMin: 0, km: 1471, platform: "1", quota: true },
    ],
  },
  {
    trainNo: "12296",
    trainName: "Sanghamitra SF Express",
    type: "SF Express",
    originRunsDays: [0, 1, 2, 3, 4, 5, 6],
    classes: ["2S", "SL", "3E", "3A", "2A", "1A"],
    quotas: ["GN", "LD", "TQ", "SS", "PT"],
    chartType: "STANDARD_2STAGE",
    pantry: true,
    eCatering: true,
    dynamicPricing: false,
    avgPunctualityPct: 80,
    stops: [
      { code: "SBC", depMin: 540, haltMin: 0, km: 0, platform: "1", quota: true },
      { code: "BZA", arrMin: 1200, depMin: 1210, haltMin: 10, km: 660, platform: "4", quota: true },
      { code: "BPQ", arrMin: 1620, depMin: 1625, haltMin: 5, km: 1110, platform: "1", quota: true },
      { code: "NGP", arrMin: 1800, depMin: 1810, haltMin: 10, km: 1318, platform: "1", quota: true },
      { code: "ET", arrMin: 2070, depMin: 2080, haltMin: 10, km: 1615, platform: "2", quota: true },
      { code: "PPI", arrMin: 2138, depMin: 2140, haltMin: 2, km: 1682, platform: "1", quota: true }, // 11:40 AM
      { code: "JBP", arrMin: 2290, depMin: 2300, haltMin: 10, km: 1860, platform: "6", quota: true }, // 2:10 PM (2h30m)
      { code: "KTE", arrMin: 2380, depMin: 2385, haltMin: 5, km: 1951, platform: "2", quota: true },
      { code: "STA", arrMin: 2470, depMin: 2475, haltMin: 5, km: 2049, platform: "1", quota: true },
      { code: "PRYJ", arrMin: 2670, depMin: 2680, haltMin: 10, km: 2227, platform: "4", quota: true },
      { code: "DDU", arrMin: 2830, depMin: 2840, haltMin: 10, km: 2370, platform: "3", quota: true },
      { code: "PNBE", arrMin: 3040, haltMin: 0, km: 2582, platform: "1", quota: true },
    ],
  },
  {
    trainNo: "11062",
    trainName: "Pawan Express (Return)",
    type: "Mail/Express",
    originRunsDays: [0, 1, 2, 3, 4, 5, 6],
    classes: ["2S", "SL", "3E", "3A", "2A", "1A"],
    quotas: ["GN", "LD", "TQ", "SS"],
    chartType: "STANDARD_2STAGE",
    pantry: true,
    eCatering: true,
    dynamicPricing: false,
    avgPunctualityPct: 76,
    stops: [
      { code: "JYG", depMin: 790, haltMin: 0, km: 0, platform: "1", quota: true },
      { code: "DBG", arrMin: 895, depMin: 900, haltMin: 5, km: 68, platform: "1" },
      { code: "MFP", arrMin: 1015, depMin: 1020, haltMin: 5, km: 157, platform: "2", quota: true },
      { code: "PNBE", arrMin: 1170, depMin: 1180, haltMin: 10, km: 260, platform: "4", quota: true },
      { code: "DDU", arrMin: 1380, depMin: 1390, haltMin: 10, km: 472, platform: "2", quota: true },
      { code: "PRYJ", arrMin: 1560, depMin: 1580, haltMin: 20, km: 615, platform: "3", quota: true },
      { code: "STA", arrMin: 1795, depMin: 1800, haltMin: 5, km: 793, platform: "2", quota: true },
      { code: "KTE", arrMin: 1890, depMin: 1895, haltMin: 5, km: 891, platform: "3", quota: true },
      { code: "JBP", arrMin: 1990, depMin: 2000, haltMin: 10, km: 982, platform: "1", quota: true }, // 09:20
      { code: "NU", arrMin: 2070, depMin: 2072, haltMin: 2, km: 1066, platform: "1" },
      { code: "GDYA", arrMin: 2110, depMin: 2112, haltMin: 2, km: 1111, platform: "1" },
      { code: "PPI", arrMin: 2150, depMin: 2152, haltMin: 2, km: 1160, platform: "1", quota: true }, // 11:50 (2h30m)
      { code: "ET", arrMin: 2225, depMin: 2235, haltMin: 10, km: 1227, platform: "2", quota: true },
      { code: "BSL", arrMin: 2520, depMin: 2525, haltMin: 5, km: 1534, platform: "3", quota: true },
      { code: "NK", arrMin: 2740, depMin: 2745, haltMin: 5, km: 1791, platform: "2", quota: true },
      { code: "KYN", arrMin: 2945, depMin: 2948, haltMin: 3, km: 1924, platform: "4", quota: true },
      { code: "LTT", arrMin: 3000, haltMin: 0, km: 1962, platform: "3", quota: true },
    ],
  },
  {
    trainNo: "18234",
    trainName: "Narmada Express (Return)",
    type: "Mail/Express",
    originRunsDays: [0, 1, 2, 3, 4, 5, 6],
    classes: ["2S", "SL", "3E", "3A", "2A", "1A"],
    quotas: ["GN", "LD", "TQ", "SS"],
    chartType: "STANDARD_2STAGE",
    pantry: false,
    eCatering: true,
    dynamicPricing: false,
    avgPunctualityPct: 79,
    stops: [
      { code: "KTE", depMin: 1110, haltMin: 0, km: 0, platform: "2", quota: true },
      { code: "JBP", arrMin: 1245, depMin: 1260, haltMin: 15, km: 91, platform: "6", quota: true }, // 21:00
      { code: "MML", arrMin: 1272, depMin: 1274, haltMin: 2, km: 95, platform: "1" },
      { code: "SRID", arrMin: 1315, depMin: 1317, haltMin: 2, km: 145, platform: "1" },
      { code: "NU", arrMin: 1352, depMin: 1354, haltMin: 2, km: 175, platform: "1" },
      { code: "GDYA", arrMin: 1390, depMin: 1392, haltMin: 2, km: 220, platform: "1" },
      { code: "PPI", arrMin: 1425, depMin: 1427, haltMin: 2, km: 269, platform: "1", quota: true }, // 23:45
      { code: "ET", arrMin: 1500, depMin: 1515, haltMin: 15, km: 336, platform: "2", quota: true },
      { code: "BPL", arrMin: 1645, depMin: 1655, haltMin: 10, km: 428, platform: "2", quota: true },
      { code: "UJN", arrMin: 1920, depMin: 1935, haltMin: 15, km: 612, platform: "1", quota: true },
      { code: "INDB", arrMin: 2045, haltMin: 0, km: 691, platform: "4", quota: true },
    ],
  },
  {
    trainNo: "22146",
    trainName: "Rewa - Bhopal SF Express",
    type: "SF Express",
    originRunsDays: [0, 1, 2, 3, 4, 5, 6],
    classes: ["2S", "SL", "3E", "3A", "2A", "1A"],
    quotas: ["GN", "LD", "TQ", "SS"],
    chartType: "STANDARD_2STAGE",
    pantry: false,
    eCatering: true,
    dynamicPricing: false,
    avgPunctualityPct: 90,
    stops: [
      { code: "REWA", depMin: 1200, haltMin: 0, km: 0, platform: "1", quota: true },
      { code: "STA", arrMin: 1270, depMin: 1275, haltMin: 5, km: 50, platform: "1", quota: true },
      { code: "KTE", arrMin: 1365, depMin: 1370, haltMin: 5, km: 148, platform: "3", quota: true },
      { code: "JBP", arrMin: 1460, depMin: 1470, haltMin: 10, km: 239, platform: "6", quota: true }, // 00:30
      { code: "NU", arrMin: 1535, depMin: 1537, haltMin: 2, km: 323, platform: "1" },
      { code: "GDYA", arrMin: 1572, depMin: 1574, haltMin: 2, km: 368, platform: "1" },
      { code: "PPI", arrMin: 1612, depMin: 1614, haltMin: 2, km: 417, platform: "1", quota: true }, // 02:52
      { code: "ET", arrMin: 1685, depMin: 1695, haltMin: 10, km: 484, platform: "2", quota: true },
      { code: "BPL", arrMin: 1815, depMin: 1818, haltMin: 3, km: 570, platform: "2", quota: true },
      { code: "RKMP", arrMin: 1835, haltMin: 0, km: 576, platform: "1", quota: true },
    ],
  },

  /* ---- Existing Split-Ticket App Routes (12138 / 12106 / 11077) ---- */
  {
    trainNo: "12138",
    trainName: "Punjab Mail",
    type: "SF Express",
    originRunsDays: [0, 1, 2, 3, 4, 5, 6],
    classes: ["2S", "SL", "3A", "2A", "1A"],
    quotas: ["GN", "LD", "TQ", "SS", "PT"],
    chartType: "STANDARD_2STAGE",
    pantry: true,
    eCatering: true,
    dynamicPricing: false,
    avgPunctualityPct: 82,
    stops: [
      { code: "FZR", depMin: 0, haltMin: 0, km: 0, platform: "1", quota: true },
      { code: "NDLS", arrMin: 315, depMin: 330, haltMin: 15, km: 386, platform: "3", quota: true },
      { code: "AGC", arrMin: 495, depMin: 500, haltMin: 5, km: 581, platform: "2", quota: true },
      { code: "GWL", arrMin: 605, depMin: 610, haltMin: 5, km: 699, platform: "1", quota: true },
      { code: "JHS", arrMin: 690, depMin: 700, haltMin: 10, km: 796, platform: "4", quota: true },
      { code: "BINA", arrMin: 820, depMin: 825, haltMin: 5, km: 949, platform: "2", quota: true },
      { code: "BPL", arrMin: 1085, depMin: 1110, haltMin: 25, km: 1088, platform: "2", quota: true }, // 18:30
      { code: "ET", arrMin: 1215, depMin: 1225, haltMin: 10, km: 1180, platform: "2", quota: true },
      { code: "KNW", arrMin: 1410, depMin: 1415, haltMin: 5, km: 1364, platform: "2", quota: true },
      { code: "BSL", arrMin: 1595, depMin: 1605, haltMin: 10, km: 1487, platform: "3", quota: true },
      { code: "NK", arrMin: 1815, depMin: 1857, haltMin: 42, km: 1744, platform: "2", quota: true },
      { code: "KYN", arrMin: 2045, depMin: 2050, haltMin: 5, km: 1877, platform: "4", quota: true },
      { code: "DR", arrMin: 2080, depMin: 2083, haltMin: 3, km: 1922, platform: "5", quota: true },
      { code: "CSMT", arrMin: 2100, haltMin: 0, km: 1931, platform: "18", quota: true },
    ],
  },
  {
    trainNo: "12137",
    trainName: "Punjab Mail (UP)",
    type: "SF Express",
    originRunsDays: [0, 1, 2, 3, 4, 5, 6],
    classes: ["2S", "SL", "3A", "2A", "1A"],
    quotas: ["GN", "LD", "TQ", "SS", "PT"],
    chartType: "STANDARD_2STAGE",
    pantry: true,
    eCatering: true,
    dynamicPricing: false,
    avgPunctualityPct: 81,
    stops: [
      { code: "CSMT", depMin: 1175, haltMin: 0, km: 0, platform: "18", quota: true }, // 19:35
      { code: "DR", arrMin: 1188, depMin: 1191, haltMin: 3, km: 9, platform: "5", quota: true }, // 19:48 / 19:51
      { code: "TNA", arrMin: 1210, depMin: 1212, haltMin: 2, km: 33, platform: "5" }, // 20:10 / 20:12
      { code: "KYN", arrMin: 1232, depMin: 1235, haltMin: 3, km: 54, platform: "4", quota: true }, // 20:32 / 20:35
      { code: "NK", arrMin: 1375, depMin: 1380, haltMin: 5, km: 187, platform: "2", quota: true }, // 22:55 / 23:00
      { code: "BSL", arrMin: 1575, depMin: 1580, haltMin: 5, km: 444, platform: "3", quota: true }, // 02:15+1
      { code: "KNW", arrMin: 1700, depMin: 1705, haltMin: 5, km: 567, platform: "2", quota: true }, // 04:20+1
      { code: "ET", arrMin: 1855, depMin: 1865, haltMin: 10, km: 751, platform: "2", quota: true }, // 06:55+1
      { code: "BPL", arrMin: 2000, depMin: 2010, haltMin: 10, km: 843, platform: "2", quota: true }, // 09:20+1
      { code: "BINA", arrMin: 2130, depMin: 2135, haltMin: 5, km: 982, platform: "2", quota: true }, // 11:30+1
      { code: "JHS", arrMin: 2270, depMin: 2280, haltMin: 10, km: 1135, platform: "4", quota: true }, // 13:50+1
      { code: "GWL", arrMin: 2365, depMin: 2370, haltMin: 5, km: 1232, platform: "1", quota: true }, // 15:25+1
      { code: "AGC", arrMin: 2480, depMin: 2485, haltMin: 5, km: 1350, platform: "2", quota: true }, // 17:20+1
      { code: "NDLS", arrMin: 2715, depMin: 2740, haltMin: 25, km: 1545, platform: "3", quota: true }, // 21:15+1
      { code: "FZR", arrMin: 3190, haltMin: 0, km: 1931, platform: "1", quota: true }, // 05:10+2
    ],
  },
  {
    trainNo: "12106",
    trainName: "Vidarbha SF Express",
    type: "SF Express",
    originRunsDays: [0, 1, 2, 3, 4, 5, 6],
    classes: ["2S", "SL", "3A", "2A", "1A"],
    quotas: ["GN", "LD", "TQ", "SS"],
    chartType: "STANDARD_2STAGE",
    pantry: false,
    eCatering: true,
    dynamicPricing: false,
    avgPunctualityPct: 87,
    stops: [
      { code: "G", depMin: 1020, haltMin: 0, km: 0, platform: "1", quota: true },
      { code: "NGP", arrMin: 1150, depMin: 1165, haltMin: 15, km: 130, platform: "1", quota: true },
      { code: "WR", arrMin: 1235, depMin: 1238, haltMin: 3, km: 209, platform: "1" },
      { code: "BD", arrMin: 1320, depMin: 1325, haltMin: 5, km: 304, platform: "1", quota: true },
      { code: "BSL", arrMin: 1595, depMin: 1610, haltMin: 15, km: 523, platform: "3", quota: true },
      { code: "NK", arrMin: 1810, depMin: 1822, haltMin: 12, km: 780, platform: "2", quota: true },
      { code: "KYN", arrMin: 2080, depMin: 2085, haltMin: 5, km: 913, platform: "4", quota: true },
      { code: "TNA", arrMin: 2112, depMin: 2114, haltMin: 2, km: 933, platform: "5" },
      { code: "DR", arrMin: 2134, depMin: 2137, haltMin: 3, km: 958, platform: "5", quota: true },
      { code: "CSMT", arrMin: 2155, haltMin: 0, km: 967, platform: "15", quota: true },
    ],
  },
  {
    trainNo: "12105",
    trainName: "Vidarbha SF Express (UP)",
    type: "SF Express",
    originRunsDays: [0, 1, 2, 3, 4, 5, 6],
    classes: ["2S", "SL", "3A", "2A", "1A"],
    quotas: ["GN", "LD", "TQ", "SS"],
    chartType: "STANDARD_2STAGE",
    pantry: false,
    eCatering: true,
    dynamicPricing: false,
    avgPunctualityPct: 86,
    stops: [
      { code: "CSMT", depMin: 1145, haltMin: 0, km: 0, platform: "15", quota: true }, // 19:05
      { code: "DR", arrMin: 1158, depMin: 1161, haltMin: 3, km: 9, platform: "5", quota: true }, // 19:18 / 19:21
      { code: "TNA", arrMin: 1182, depMin: 1184, haltMin: 2, km: 33, platform: "5" }, // 19:42 / 19:44
      { code: "KYN", arrMin: 1205, depMin: 1208, haltMin: 3, km: 54, platform: "4", quota: true }, // 20:05 / 20:08
      { code: "NK", arrMin: 1350, depMin: 1355, haltMin: 5, km: 187, platform: "2", quota: true }, // 22:30 / 22:35
      { code: "BSL", arrMin: 1545, depMin: 1550, haltMin: 5, km: 444, platform: "3", quota: true }, // 01:45+1
      { code: "BD", arrMin: 1735, depMin: 1740, haltMin: 5, km: 663, platform: "1", quota: true }, // 04:55+1
      { code: "WR", arrMin: 1820, depMin: 1823, haltMin: 3, km: 758, platform: "1" }, // 06:20+1
      { code: "NGP", arrMin: 1905, depMin: 1920, haltMin: 15, km: 837, platform: "1", quota: true }, // 07:45+1
      { code: "G", arrMin: 2055, haltMin: 0, km: 967, platform: "1", quota: true }, // 10:15+1
    ],
  },
  {
    trainNo: "12127",
    trainName: "Mumbai CSMT - Pune Intercity SF",
    type: "Intercity",
    originRunsDays: [0, 1, 2, 3, 4, 5, 6],
    classes: ["2S", "CC", "EC"],
    quotas: ["GN", "LD", "TQ", "SS"],
    chartType: "CHAIR_CAR",
    pantry: false,
    eCatering: true,
    dynamicPricing: false,
    avgPunctualityPct: 91,
    stops: [
      { code: "CSMT", depMin: 400, haltMin: 0, km: 0, platform: "10", quota: true }, // 06:40
      { code: "DR", arrMin: 411, depMin: 413, haltMin: 2, km: 9, platform: "5", quota: true }, // 06:51 / 06:53
      { code: "TNA", arrMin: 433, depMin: 435, haltMin: 2, km: 33, platform: "5" }, // 07:13 / 07:15
      { code: "KYN", arrMin: 452, depMin: 455, haltMin: 3, km: 54, platform: "4", quota: true }, // 07:32 / 07:35
      { code: "LNL", arrMin: 525, depMin: 527, haltMin: 2, km: 128, platform: "1" }, // 08:45 / 08:47
      { code: "PUNE", arrMin: 595, haltMin: 0, km: 192, platform: "3", quota: true }, // 09:55
    ],
  },
  {
    trainNo: "11077",
    trainName: "Jhelum Express",
    type: "Mail/Express",
    originRunsDays: [0, 1, 2, 3, 4, 5, 6],
    classes: ["2S", "SL", "3A", "2A"],
    quotas: ["GN", "LD", "TQ", "SS"],
    chartType: "STANDARD_2STAGE",
    pantry: true,
    eCatering: true,
    dynamicPricing: false,
    avgPunctualityPct: 75,
    stops: [
      { code: "PUNE", depMin: 475, haltMin: 0, km: 0, platform: "3", quota: true },
      { code: "LNL", arrMin: 575, depMin: 578, haltMin: 3, km: 64, platform: "1" },
      { code: "KYN", arrMin: 655, depMin: 660, haltMin: 5, km: 139, platform: "4", quota: true },
      { code: "CSMT", arrMin: 695, haltMin: 0, km: 192, platform: "16", quota: true },
    ],
  },

  /* ---- Flagship National Trains ---- */
  {
    trainNo: "12952",
    trainName: "Mumbai Tejas Rajdhani",
    type: "Rajdhani",
    originRunsDays: [0, 1, 2, 3, 4, 5, 6],
    classes: ["3A", "2A", "1A"],
    quotas: ["GN", "LD", "TQ"],
    chartType: "DYNAMIC_FLEXI",
    pantry: true,
    eCatering: false,
    dynamicPricing: true,
    cateringChargeAC: 365,
    avgPunctualityPct: 95,
    stops: [
      { code: "NDLS", depMin: 1015, haltMin: 0, km: 0, platform: "3", quota: true },
      { code: "KOTA", arrMin: 1300, depMin: 1310, haltMin: 10, km: 465, platform: "1", quota: true },
      { code: "BRC", arrMin: 1680, depMin: 1690, haltMin: 10, km: 993, platform: "1", quota: true },
      { code: "ST", arrMin: 1785, depMin: 1790, haltMin: 5, km: 1122, platform: "1", quota: true },
      { code: "BVI", arrMin: 1955, depMin: 1958, haltMin: 3, km: 1355, platform: "6" },
      { code: "BCT", arrMin: 1995, haltMin: 0, km: 1384, platform: "1", quota: true },
    ],
  },
  {
    trainNo: "12002",
    trainName: "New Delhi - RKMP Shatabdi",
    type: "Shatabdi",
    originRunsDays: [0, 1, 2, 3, 4, 5, 6],
    classes: ["CC", "EC"],
    quotas: ["GN", "LD", "TQ"],
    chartType: "DYNAMIC_FLEXI",
    pantry: true,
    eCatering: false,
    dynamicPricing: true,
    cateringChargeAC: 280,
    avgPunctualityPct: 94,
    stops: [
      { code: "NDLS", depMin: 360, haltMin: 0, km: 0, platform: "1", quota: true },
      { code: "AGC", arrMin: 477, depMin: 482, haltMin: 5, km: 195, platform: "1", quota: true },
      { code: "GWL", arrMin: 560, depMin: 565, haltMin: 5, km: 313, platform: "1", quota: true },
      { code: "JHS", arrMin: 640, depMin: 648, haltMin: 8, km: 410, platform: "2", quota: true },
      { code: "BINA", arrMin: 750, depMin: 752, haltMin: 2, km: 563, platform: "2" },
      { code: "BPL", arrMin: 860, depMin: 865, haltMin: 5, km: 702, platform: "2", quota: true },
      { code: "RKMP", arrMin: 880, haltMin: 0, km: 708, platform: "1", quota: true },
    ],
  },
  {
    trainNo: "22436",
    trainName: "Varanasi Vande Bharat Express",
    type: "Vande Bharat",
    originRunsDays: [0, 1, 2, 3, 5, 6], // Thu off
    classes: ["CC", "EC"],
    quotas: ["GN", "LD", "TQ"],
    chartType: "CHAIR_CAR",
    pantry: true,
    eCatering: false,
    dynamicPricing: false,
    cateringChargeAC: 310,
    avgPunctualityPct: 97,
    stops: [
      { code: "NDLS", depMin: 360, haltMin: 0, km: 0, platform: "16", quota: true },
      { code: "CNB", arrMin: 608, depMin: 610, haltMin: 2, km: 440, platform: "1", quota: true },
      { code: "PRYJ", arrMin: 728, depMin: 730, haltMin: 2, km: 635, platform: "6", quota: true },
      { code: "BSB", arrMin: 840, haltMin: 0, km: 759, platform: "1", quota: true },
    ],
  },
  {
    trainNo: "12302",
    trainName: "Howrah Rajdhani Express",
    type: "Rajdhani",
    originRunsDays: [0, 1, 2, 3, 4, 6], // Fri off
    classes: ["3A", "2A", "1A"],
    quotas: ["GN", "LD", "TQ"],
    chartType: "DYNAMIC_FLEXI",
    pantry: true,
    eCatering: false,
    dynamicPricing: true,
    cateringChargeAC: 390,
    avgPunctualityPct: 93,
    stops: [
      { code: "NDLS", depMin: 1010, haltMin: 0, km: 0, platform: "9", quota: true },
      { code: "CNB", arrMin: 1300, depMin: 1305, haltMin: 5, km: 440, platform: "1", quota: true },
      { code: "PRYJ", arrMin: 1423, depMin: 1425, haltMin: 2, km: 635, platform: "1", quota: true },
      { code: "DDU", arrMin: 1555, depMin: 1565, haltMin: 10, km: 787, platform: "2", quota: true },
      { code: "GAYA", arrMin: 1695, depMin: 1698, haltMin: 3, km: 991, platform: "1", quota: true },
      { code: "DHN", arrMin: 1850, depMin: 1855, haltMin: 5, km: 1189, platform: "2", quota: true },
      { code: "ASN", arrMin: 1910, depMin: 1912, haltMin: 2, km: 1248, platform: "3" },
      { code: "HWH", arrMin: 2035, haltMin: 0, km: 1451, platform: "9", quota: true },
    ],
  },
];

/* ---------------------------------------------------------------------------
   Helpers
--------------------------------------------------------------------------- */

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function fmtTime12(hm24: string): string {
  const [hh, mm] = hm24.split(":").map(Number);
  const period = hh >= 12 ? "PM" : "AM";
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${String(mm).padStart(2, "0")} ${period}`;
}

function dayOfWeekISO(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1).getDay();
}

function boardingRunsDays(train: CatalogTrain, fromStop: CatalogStop): number[] {
  const dep = fromStop.depMin ?? fromStop.arrMin ?? 0;
  const offset = dayOffset(dep);
  const days = new Set<number>();
  for (const d of train.originRunsDays) {
    days.add((d + offset) % 7);
  }
  return [...days].sort((a, b) => a - b);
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

/* Realistic Indian Railways per-km base fare rate (INR/km, tapered for long distance) */
function baseFareForDistance(km: number, cls: FullTravelClass, type: TrainType): number {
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
  const premiumBoost =
    type === "Rajdhani" || type === "Vande Bharat" || type === "Shatabdi" ? 1.18 : 1.0;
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
  const raw = Math.max(minBase[cls], d * perKm[cls] * taper * premiumBoost);
  return Math.round(raw / 5) * 5;
}

function tatkalChargeFor(baseFare: number, cls: FullTravelClass, quota: FullQuota): number {
  if (quota !== "TQ" && quota !== "PT") return 0;
  if (cls === "1A" || cls === "EC") return 0;
  const minCap: Record<FullTravelClass, [number, number]> = {
    "2S": [10, 15],
    SL: [100, 200],
    "3E": [250, 350],
    "3A": [300, 400],
    "2A": [400, 500],
    "1A": [0, 0],
    CC: [125, 225],
    EC: [0, 0],
  };
  const [min, max] = minCap[cls];
  const pct = cls === "2S" ? 0.1 : 0.3;
  const baseTq = Math.min(max, Math.max(min, Math.round((baseFare * pct) / 5) * 5));
  return quota === "PT" ? Math.round((baseTq * 1.45) / 5) * 5 : baseTq;
}

function seatAvailability(
  trainNo: string,
  from: string,
  to: string,
  date: string,
  cls: FullTravelClass,
  quota: FullQuota,
  runsOnDate: boolean
): { status: Availability; count?: number; confirmChancePct: number } {
  if (!runsOnDate) {
    return { status: "REGRET", confirmChancePct: 0 };
  }
  const h = hashStr(`${trainNo}-${from}-${to}-${date}-${cls}-${quota}`);
  const roll = h % 100;

  // Tatkal / PT rarely has RAC
  if (quota === "TQ" || quota === "PT") {
    if (cls === "1A" || cls === "EC") return { status: "REGRET", confirmChancePct: 0 };
    if (roll < 42) return { status: "CNF", count: 2 + (h % 28), confirmChancePct: 100 };
    if (quota === "PT") return { status: "REGRET", confirmChancePct: 0 };
    return { status: "WL", count: 2 + (h % 24), confirmChancePct: Math.max(15, 72 - (h % 45)) };
  }

  // Simulate realistic Indian Railways mix: more AVL in higher AC/2S, tighter in SL/3A
  const slOr3a = cls === "SL" || cls === "3A";
  const cnfCutoff = slOr3a ? 48 : 68;
  const racCutoff = slOr3a ? 68 : 82;

  if (roll < cnfCutoff) {
    return { status: "CNF", count: 4 + (h % 92), confirmChancePct: 100 };
  }
  if (roll < racCutoff) {
    return { status: "RAC", count: 2 + (h % 26), confirmChancePct: 86 + (h % 11) };
  }
  if (roll < 96) {
    const wl = 3 + (h % 48);
    return { status: "WL", count: wl, confirmChancePct: Math.max(22, 82 - wl) };
  }
  return { status: "REGRET", confirmChancePct: 0 };
}

function buildClassFares(
  train: CatalogTrain,
  km: number,
  from: string,
  to: string,
  date: string,
  quota: FullQuota,
  runsOnDate: boolean
): ClassFareDetail[] {
  const ordered = CLASS_DISPLAY_ORDER.filter((c) => train.classes.includes(c));
  const sf = isSuperfast(train.type);

  return ordered.map((cls) => {
    const meta = CLASS_META[cls];
    const baseFare = baseFareForDistance(km, cls, train.type);
    const reservationCharge = meta.baseResCharge;
    const superfastCharge = sf ? meta.sfCharge : 0;
    const cateringCharge =
      meta.isAC && train.cateringChargeAC
        ? Math.round((train.cateringChargeAC * Math.min(1, Math.max(0.45, km / 700))) / 5) * 5
        : !meta.isAC && train.cateringChargeNonAC
          ? train.cateringChargeNonAC
          : 0;
    const h = hashStr(`${train.trainNo}-${date}-${cls}`);
    const dynamicCharge = train.dynamicPricing
      ? Math.round((baseFare * ((1 + (h % 3)) * 0.1)) / 5) * 5
      : 0;
    const tatkalCharge = tatkalChargeFor(baseFare, cls, quota);
    const subtotalBeforeGst =
      baseFare + reservationCharge + superfastCharge + cateringCharge + dynamicCharge + tatkalCharge;
    const gst = meta.isAC ? Math.round(subtotalBeforeGst * meta.gstRate) : 0;
    const totalFare = subtotalBeforeGst + gst;

    // Official IRCTC convenience fees: ₹15+18%GST Non-AC (₹17.70) / ₹30+18%GST AC (₹35.40)
    // UPI gets ₹5/₹10 discount: ₹10+GST Non-AC (₹11.80) / ₹20+GST AC (₹23.60)
    const convenienceFeeUPI = meta.isAC ? 23.6 : 11.8;
    const convenienceFeeCard = meta.isAC ? 35.4 : 17.7;

    const avail = seatAvailability(train.trainNo, from, to, date, cls, quota, runsOnDate);

    return {
      code: cls,
      name: meta.name,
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
      status: avail.status,
      count: avail.count,
      confirmChancePct: avail.confirmChancePct,
      berthLayout: meta.berthLayout,
      tatkalOpen: meta.tatkalOpen,
    };
  });
}

function buildChartInfo(
  train: CatalogTrain,
  departMinOfDay: number,
  date: string,
  runsOnDate: boolean
): TrainChartInfo {
  const isMorning = departMinOfDay < 12 * 60;
  const firstChartMin = isMorning ? 20 * 60 : Math.max(0, departMinOfDay - 240);
  const secondChartMin = (departMinOfDay - 30 + 1440) % 1440;

  const firstChartTime = isMorning
    ? `${fmtTime12(toHM(firstChartMin))} (Prev Day)`
    : `${fmtTime12(toHM(firstChartMin))} (4 hrs prior)`;
  const secondChartTime = `${fmtTime12(toHM(secondChartMin))} (30 mins prior)`;

  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;

  let chartStatusForDate: TrainChartInfo["chartStatusForDate"] = "NOT_PREPARED";
  let chartStatusLabel = "Chart Not Prepared";
  let currentBookingOpen = false;

  if (!runsOnDate) {
    chartStatusForDate = "NOT_RUNNING";
    chartStatusLabel = "Not Running";
  } else if (date === todayStr) {
    const nowMin = now.getHours() * 60 + now.getMinutes();
    if (nowMin >= departMinOfDay - 30 && nowMin <= departMinOfDay + 120) {
      chartStatusForDate = "FINAL_CHART_PREPARED";
      chartStatusLabel = "Final Chart Prepared";
    } else if (isMorning || nowMin >= departMinOfDay - 240) {
      chartStatusForDate = "FIRST_CHART_PREPARED";
      chartStatusLabel = "1st Chart Prepared · Current Booking";
      currentBookingOpen = true;
    }
  }

  return {
    type: train.chartType,
    firstChartTime,
    firstChartRule: isMorning
      ? "For early/morning trains (00:00–12:00), 1st reservation chart is prepared the previous evening around 8:00 PM."
      : "Prepared approximately 4 hours before scheduled departure from the charting station.",
    secondChartTime,
    secondChartRule: "Final reservation chart releases 30 minutes before departure after Current Booking closes.",
    currentBookingOpen,
    chartStatusForDate,
    chartStatusLabel,
    autoUpgradeEligible: !train.dynamicPricing && train.classes.some((c) => c === "SL" || c === "3A"),
    pantryAvailable: train.pantry,
    eCateringAvailable: train.eCatering,
    dynamicPricing: train.dynamicPricing,
  };
}

function splitSupportExists(from: string, to: string): boolean {
  return TRAIN_CATALOG.some((t) => {
    const i = t.stops.findIndex((s) => s.code === from);
    const j = t.stops.findIndex((s) => s.code === to);
    return i !== -1 && j !== -1 && i < j;
  });
}

/* ---------------------------------------------------------------------------
   Main Search Function
--------------------------------------------------------------------------- */

export function searchCatalogTrains(params: {
  from: string;
  to: string;
  date: string;
  quota?: FullQuota;
  filterMode?: "date" | "all";
}): TrainSearchResponse {
  const from = params.from.trim().toUpperCase();
  const to = params.to.trim().toUpperCase();
  const date = params.date;
  const quota: FullQuota = params.quota ?? "GN";
  const filterMode: "date" | "all" = params.filterMode ?? "all";
  const selectedDay = dayOfWeekISO(date);

  const matches: TrainSearchEntry[] = [];

  for (const train of TRAIN_CATALOG) {
    const fromIdx = train.stops.findIndex((s) => s.code === from);
    const toIdx = train.stops.findIndex((s) => s.code === to);
    if (fromIdx === -1 || toIdx === -1 || fromIdx >= toIdx) continue;

    const fromStop = train.stops[fromIdx];
    const toStop = train.stops[toIdx];
    const depAbs = fromStop.depMin ?? fromStop.arrMin ?? 0;
    const arrAbs = toStop.arrMin ?? toStop.depMin ?? 0;
    const durationMin = Math.max(20, arrAbs - depAbs);
    const distanceKm = Math.max(15, toStop.km - fromStop.km);
    const depOffsetFromOrigin = dayOffset(depAbs);

    const departTime = toHM(depAbs);
    const arriveTime = toHM(arrAbs);
    const arriveDayOffset = Math.max(0, dayOffset(arrAbs) - depOffsetFromOrigin);
    const runsDays = boardingRunsDays(train, fromStop);
    const runsOnSelectedDate = runsDays.includes(selectedDay);

    if (filterMode === "date" && !runsOnSelectedDate) continue;

    const classes = buildClassFares(train, distanceKm, from, to, date, quota, runsOnSelectedDate);
    const cheapestFare = classes.length ? Math.min(...classes.map((c) => c.totalFare)) : 0;

    // Next 7 days strip (starting from selected date)
    const primaryClass: FullTravelClass = classes.find((c) => c.code === "SL")?.code ?? classes[0]?.code ?? "SL";
    const dateAvailability: DateAvailabilitySlot[] = [];
    const nextRunningDates: string[] = [];
    for (let i = 0; i < 14; i++) {
      const d = addDaysISO(date, i);
      const dow = dayOfWeekISO(d);
      const runs = runsDays.includes(dow);
      if (runs && nextRunningDates.length < 6) nextRunningDates.push(d);
      if (i < 7) {
        const [, mm, dd] = d.split("-").map(Number);
        const dtObj = new Date(Number(d.slice(0, 4)), (mm ?? 1) - 1, dd ?? 1);
        const avail = runs
          ? seatAvailability(train.trainNo, from, to, d, primaryClass, quota, true)
          : null;
        dateAvailability.push({
          date: d,
          dayShort: DAY_NAMES[dow],
          dayNum: dd ?? 1,
          monthShort: dtObj.toLocaleDateString("en-IN", { month: "short" }),
          runs,
          status: runs && avail ? avail.status : "NOT_RUN",
          count: avail?.count,
          primaryClass,
        });
      }
    }

    const schedule: ScheduleStopView[] = train.stops.map((st, idx) => ({
      code: st.code,
      name: stationByCode(st.code)?.name ?? st.code,
      arrTime: st.arrMin != null ? fmtTime12(toHM(st.arrMin)) : null,
      depTime: st.depMin != null ? fmtTime12(toHM(st.depMin)) : null,
      arrDayOffset: st.arrMin != null ? Math.max(0, dayOffset(st.arrMin) - depOffsetFromOrigin) : 0,
      depDayOffset: st.depMin != null ? Math.max(0, dayOffset(st.depMin) - depOffsetFromOrigin) : 0,
      haltMin: st.haltMin,
      km: st.km,
      platform: st.platform ?? "—",
      isQuotaJunction: Boolean(st.quota),
      isFrom: idx === fromIdx,
      isTo: idx === toIdx,
      inSegment: idx >= fromIdx && idx <= toIdx,
    }));

    const originStop = train.stops[0];
    const destStop = train.stops[train.stops.length - 1];

    matches.push({
      trainNo: train.trainNo,
      trainName: train.trainName,
      type: train.type,
      from,
      fromName: stationByCode(from)?.name ?? from,
      to,
      toName: stationByCode(to)?.name ?? to,
      originCode: originStop.code,
      originName: stationByCode(originStop.code)?.name ?? originStop.code,
      destCode: destStop.code,
      destName: stationByCode(destStop.code)?.name ?? destStop.code,
      departTime,
      departTime12: fmtTime12(departTime),
      departDayOffset: 0,
      arriveTime,
      arriveTime12: fmtTime12(arriveTime),
      arriveDayOffset,
      durationMin,
      distanceKm,
      stopsCount: Math.max(0, toIdx - fromIdx - 1),
      runsDays,
      runsOnSelectedDate,
      nextRunningDates,
      dateAvailability,
      quota,
      classes,
      cheapestFare,
      chart: buildChartInfo(train, depAbs % 1440, date, runsOnSelectedDate),
      avgPunctualityPct: train.avgPunctualityPct,
      coachComposition: train.coachComposition,
      schedule,
      splitCheckSupported: splitSupportExists(from, to),
      dataSource: "demo",
    });
  }

  // Sort by departure time ascending
  matches.sort((a, b) => a.departTime.localeCompare(b.departTime));

  return {
    from,
    fromName: stationByCode(from)?.name ?? from,
    to,
    toName: stationByCode(to)?.name ?? to,
    date,
    dayName: DAY_NAMES[selectedDay],
    quota,
    filterMode,
    totalFound: matches.length,
    runningOnDateCount: matches.filter((m) => m.runsOnSelectedDate).length,
    trains: matches,
    popularAlternatives:
      matches.length === 0
        ? [
            { from: "PPI", to: "JBP", label: "Pipariya → Jabalpur" },
            { from: "BPL", to: "CSMT", label: "Bhopal → Mumbai CSMT" },
            { from: "NDLS", to: "BCT", label: "New Delhi → Mumbai Central" },
            { from: "NDLS", to: "HWH", label: "New Delhi → Howrah" },
            { from: "NDLS", to: "BSB", label: "New Delhi → Varanasi" },
            { from: "BPL", to: "JBP", label: "Bhopal → Jabalpur" },
          ]
        : undefined,
    note: "Indicative Indian Railways fares & simulated seat availability — re-verify live inventory on IRCTC before booking.",
  };
}
