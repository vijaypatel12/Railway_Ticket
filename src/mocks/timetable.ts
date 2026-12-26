import { TRAIN_CATALOG } from "@/lib/train-catalog";

/* Sandbox timetable. Minutes are absolute minutes from the train's origin-day
   midnight (values >= 1440 simply mean "next calendar day"). The mock engine
   derives every displayed time and day offset from these, so all data is
   generated relative to whatever date the user picks — never hard-coded. */

export interface TrainStop {
  code: string;
  arrMin?: number;
  depMin?: number;
  haltMin: number;
}

export interface Train {
  trainNo: string;
  trainName: string;
  stops: TrainStop[];
}

/* The three hero runs stay first with their curated timings (matching the
   preset scenarios and routes gallery), followed by every additional train
   in TRAIN_CATALOG so all corridor pairs — including UP directions like
   DR → NK — work in the offline sandbox agent. */
const HERO_TRAINS: Train[] = [
  {
    trainNo: "12138",
    trainName: "Punjab Mail",
    stops: [
      { code: "ET", depMin: 980, haltMin: 0 }, // 16:20
      { code: "BPL", arrMin: 1085, depMin: 1110, haltMin: 25 }, // 18:05 / 18:30
      { code: "BSL", arrMin: 1595, depMin: 1605, haltMin: 10 }, // 02:35+1 / 02:45+1
      { code: "NK", arrMin: 1815, depMin: 1857, haltMin: 42 }, // 06:15+1 / 06:57+1
      { code: "KYN", arrMin: 2045, depMin: 2050, haltMin: 5 }, // 10:05+1 / 10:10+1
      { code: "DR", arrMin: 2080, depMin: 2083, haltMin: 3 }, // 10:40+1 / 10:43+1
      { code: "CSMT", arrMin: 2100, haltMin: 0 }, // 11:00+1
    ],
  },
  {
    trainNo: "12106",
    trainName: "Vidarbha SF Express",
    stops: [
      { code: "NGP", depMin: 1165, haltMin: 0 }, // 19:25
      { code: "BSL", arrMin: 1595, depMin: 1610, haltMin: 15 }, // 02:35+1 / 02:50+1
      { code: "NK", arrMin: 1810, depMin: 1822, haltMin: 12 }, // 06:10+1 / 06:22+1
      { code: "KYN", arrMin: 2080, depMin: 2085, haltMin: 5 }, // 09:40+1 / 09:45+1
      { code: "TNA", arrMin: 2112, depMin: 2114, haltMin: 2 }, // 10:12+1 / 10:14+1
      { code: "DR", arrMin: 2134, depMin: 2137, haltMin: 3 }, // 10:34+1 / 10:37+1
      { code: "CSMT", arrMin: 2155, haltMin: 0 }, // 10:55+1
    ],
  },
  {
    trainNo: "11077",
    trainName: "Jhelum Express",
    stops: [
      { code: "PUNE", depMin: 475, haltMin: 0 }, // 07:55
      { code: "LNL", arrMin: 575, depMin: 578, haltMin: 3 }, // 09:35 / 09:38
      { code: "KYN", arrMin: 655, depMin: 660, haltMin: 5 }, // 10:55 / 11:00
      { code: "CSMT", arrMin: 695, haltMin: 0 }, // 11:35
    ],
  },
];

const HERO_IDS = new Set(HERO_TRAINS.map((t) => t.trainNo));

export const TRAINS: Train[] = [
  ...HERO_TRAINS,
  ...TRAIN_CATALOG.filter((t) => !HERO_IDS.has(t.trainNo)).map((t) => ({
    trainNo: t.trainNo,
    trainName: t.trainName,
    stops: t.stops.map(({ code, arrMin, depMin, haltMin }) => ({
      code,
      arrMin,
      depMin,
      haltMin,
    })),
  })),
];

export function trainByNo(trainNo: string): Train | undefined {
  return TRAINS.find((t) => t.trainNo === trainNo);
}

export function findTrainServing(from: string, to: string): Train | undefined {
  return TRAINS.find((t) => {
    const i = t.stops.findIndex((s) => s.code === from);
    const j = t.stops.findIndex((s) => s.code === to);
    return i !== -1 && j !== -1 && i < j;
  });
}

export function stopIndex(train: Train, code: string): number {
  return train.stops.findIndex((s) => s.code === code);
}

export { toHM, dayOffset as dayOf } from "@/lib/format";
