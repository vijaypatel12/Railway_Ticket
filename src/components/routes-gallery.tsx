"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { stationByCode } from "@/data/stations";
import { fmtRupees } from "@/lib/format";
import { trainByNo } from "@/mocks/timetable";
import { cn } from "@/lib/utils";

/* Four preset journeys, one card each. Statuses and fares mirror the mock
   engine's scenarios exactly; halt minutes and the junction's position along
   the line are derived from the sandbox timetable so the visuals stay honest
   if the timetable ever changes. Only statuses and counts are ever shown —
   never berth or coach numbers. */

interface JunctionInfo {
  code: string;
  name: string;
  haltMin: number;
  /** 0–1 position of the junction between origin and destination */
  frac: number;
}

interface SplitSpec {
  junction: JunctionInfo;
  legFares: [number, number];
  /** worst-of status string, e.g. "CNF + CNF" */
  status: string;
  directFare: number;
}

interface RouteSpec {
  id: string;
  trainNo: string;
  trainName: string;
  from: string;
  to: string;
  routeLabel: string;
  directStatus: string;
  split?: SplitSpec;
  footnote?: string;
  honest?: { chip: string; body: string; statLine: string };
}

/* ---- timetable-derived helpers --------------------------------------------- */

function haltMinOf(trainNo: string, code: string): number {
  const stop = trainByNo(trainNo)?.stops.find((s) => s.code === code);
  return stop?.haltMin ?? 0;
}

function junctionFrac(trainNo: string, from: string, code: string, to: string): number {
  const stops = trainByNo(trainNo)?.stops;
  const dep = stops?.find((s) => s.code === from)?.depMin;
  const arr = stops?.find((s) => s.code === to)?.arrMin;
  const jDep = stops?.find((s) => s.code === code)?.depMin;
  if (dep == null || arr == null || jDep == null || arr <= dep) return 0.5;
  const frac = (jDep - dep) / (arr - dep);
  return Math.min(0.82, Math.max(0.18, frac));
}

function junctionInfo(trainNo: string, from: string, code: string, to: string): JunctionInfo {
  return {
    code,
    name: stationByCode(code)?.name ?? code,
    haltMin: haltMinOf(trainNo, code),
    frac: junctionFrac(trainNo, from, code, to),
  };
}

const ROUTES: RouteSpec[] = [
  {
    id: "bpl-csmt",
    trainNo: "12138",
    trainName: "Punjab Mail",
    from: "BPL",
    to: "CSMT",
    routeLabel: "Bhopal Jn → Mumbai CSMT",
    directStatus: "WL 34",
    split: {
      junction: junctionInfo("12138", "BPL", "NK", "CSMT"),
      legFares: [385, 195],
      status: "CNF + CNF",
      directFare: 495,
    },
    footnote: "also probes Bhusaval (RAC 2) and Kalyan (WL 9)",
  },
  {
    id: "et-csmt",
    trainNo: "12138",
    trainName: "Punjab Mail",
    from: "ET",
    to: "CSMT",
    routeLabel: "Itarsi Jn → Mumbai CSMT",
    directStatus: "WL 21",
    split: {
      junction: junctionInfo("12138", "ET", "BSL", "CSMT"),
      legFares: [305, 295],
      status: "CNF + CNF",
      directFare: 540,
    },
    footnote: "122 stops on this run · the Nashik Road split costs ₹640",
  },
  {
    id: "ngp-tna",
    trainNo: "12106",
    trainName: "Vidarbha SF Express",
    from: "NGP",
    to: "TNA",
    routeLabel: "Nagpur Jn → Thane",
    directStatus: "WL 47",
    split: {
      junction: junctionInfo("12106", "NGP", "NK", "TNA"),
      legFares: [405, 130],
      status: "CNF + CNF",
      directFare: 515,
    },
    footnote: "also probes Bhusaval (WL 15) and Kalyan (WL 8)",
  },
  {
    id: "pune-11077",
    trainNo: "11077",
    trainName: "Jhelum Express",
    from: "PUNE",
    to: "CSMT",
    routeLabel: "Pune Jn → Mumbai CSMT",
    directStatus: "REGRET",
    honest: {
      chip: "THE HONEST CASE",
      body: "8 stops, none of them hold a GN quota pool — too short to split. The agent tells you that instead of inventing options.",
      statLine: "8 stops indexed · 1 live call · direct shows REGRET",
    },
  },
];

/* ---- small pieces ----------------------------------------------------------- */

function StatusPill({
  tone,
  label,
  value,
}: {
  tone: "danger" | "success" | "warning";
  label: string;
  value?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-wide",
        tone === "danger" && "border-danger/30 bg-danger/10 text-danger",
        tone === "success" && "border-success/30 bg-success/10 text-success",
        tone === "warning" && "border-warning/30 bg-warning/10 text-warning"
      )}
    >
      {label}
      {value ? <span className="font-mono">{value}</span> : null}
    </span>
  );
}

/* Stylised single-line route: origin (red) → pulsing junction (teal) →
   destination (red when the direct leg is waitlisted, amber when no split
   exists). Dots carry tiny station-code labels; the junction sits at its
   true relative position along the run. */
function RouteLine({
  from,
  to,
  junction,
  toTone,
  dashed,
}: {
  from: string;
  to: string;
  junction?: { code: string; frac: number };
  toTone: "danger" | "warning";
  dashed?: boolean;
}) {
  const jx = 14 + (junction?.frac ?? 0.5) * (306 - 14);
  return (
    <svg
      viewBox="0 0 320 40"
      className="mt-3.5 w-full text-foreground/40"
      role="img"
      aria-label={`${from} to ${to}${junction ? `, split point at ${junction.code}` : ", no split point on this run"}`}
    >
      <line
        x1={14}
        y1={22}
        x2={306}
        y2={22}
        stroke="currentColor"
        strokeWidth={dashed ? 2 : 1.5}
        strokeLinecap="round"
        strokeDasharray={dashed ? "1 7" : undefined}
      />

      <text x={14} y={11} textAnchor="middle" className="fill-muted-foreground font-mono text-[8px] font-semibold">
        {from}
      </text>
      <text x={306} y={11} textAnchor="middle" className="fill-muted-foreground font-mono text-[8px] font-semibold">
        {to}
      </text>

      <circle cx={14} cy={22} r={4} className="fill-danger" />
      <circle cx={306} cy={22} r={4} className={toTone === "warning" ? "fill-warning" : "fill-danger"} />

      {junction ? (
        <g>
          <circle cx={jx} cy={22} r={5} fill="none" className="pulse-ring stroke-success" strokeWidth={1.5} />
          <circle cx={jx} cy={22} r={7} fill="none" className="stroke-success/40" strokeWidth={1} />
          <circle cx={jx} cy={22} r={4.5} className="fill-success" />
          <text x={jx} y={37} textAnchor="middle" className="fill-success font-mono text-[8px] font-semibold">
            {junction.code}
          </text>
        </g>
      ) : null}
    </svg>
  );
}

/* ---- section ----------------------------------------------------------------- */

export function RoutesGallery({ onRunPreset }: { onRunPreset: (presetId: string) => void }) {
  const reduced = useReducedMotion();

  return (
    <section
      id="routes"
      aria-labelledby="routes-title"
      className="mx-auto mt-12 w-full max-w-6xl scroll-mt-24 px-4 pb-4 sm:mt-16 sm:px-6"
      style={{ contentVisibility: "auto", containIntrinsicSize: "1500px" }}
    >
      <div className="mb-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">Try it now</p>
        <h2 id="routes-title" className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">
          Journeys that split beautifully
        </h2>
        <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-muted-foreground">
          Four sandbox routes, four different stories. Tap one and the agent runs the live search above — trace and
          all.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {ROUTES.map((route, i) => {
          const splitTotal = route.split ? route.split.legFares[0] + route.split.legFares[1] : 0;
          const delta = route.split ? splitTotal - route.split.directFare : 0;

          return (
            <motion.article
              key={route.id}
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={
                reduced ? { duration: 0 } : { type: "spring", stiffness: 200, damping: 26, delay: i * 0.07 }
              }
              className={cn(
                "group flex flex-col rounded-[22px] border bg-card/75 p-4 backdrop-blur transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_-20px_rgba(10,26,42,0.28)] sm:p-5",
                route.honest
                  ? "border-warning/40 bg-warning/5 hover:border-warning/65"
                  : "border-border/75 hover:border-primary/40"
              )}
            >
              {route.honest ? (
                <span className="mb-2.5 inline-flex w-fit items-center rounded-full border border-warning/30 bg-warning/10 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-warning">
                  {route.honest.chip}
                </span>
              ) : null}

              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <span className="font-mono text-[12px] font-semibold text-muted-foreground">{route.trainNo}</span>
                <h3 className="font-display text-[15px] font-semibold tracking-tight">{route.trainName}</h3>
                <span className="ml-auto text-[12px] text-muted-foreground">{route.routeLabel}</span>
              </div>

              <RouteLine
                from={route.from}
                to={route.to}
                junction={route.split ? { code: route.split.junction.code, frac: route.split.junction.frac } : undefined}
                toTone={route.honest ? "warning" : "danger"}
                dashed={Boolean(route.honest)}
              />

              <div className="mt-3.5 flex flex-wrap gap-2">
                <StatusPill tone="danger" label="DIRECT" value={route.directStatus} />
                {route.split ? (
                  <StatusPill tone="success" label="SPLIT" value={route.split.status} />
                ) : (
                  <StatusPill tone="warning" label="NO SPLIT" />
                )}
              </div>

              {route.split ? (
                <div className="mt-3 space-y-1">
                  <p className="text-[12.5px] leading-relaxed text-muted-foreground">
                    via <span className="font-medium text-foreground">{route.split.junction.name}</span>
                    <span className="mx-1 text-muted-foreground/50" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono">{route.split.junction.haltMin}</span> min halt
                  </p>
                  <p className="text-[12.5px] leading-relaxed">
                    <span className="font-semibold text-foreground">Split {fmtRupees(splitTotal)}</span>{" "}
                    <span className="font-mono text-[11.5px] text-muted-foreground">
                      ({fmtRupees(route.split.legFares[0])} + {fmtRupees(route.split.legFares[1])})
                    </span>{" "}
                    <span className="text-muted-foreground">vs direct {fmtRupees(route.split.directFare)} SL</span>
                  </p>
                  {delta > 0 ? (
                    <p className="text-[12px] leading-relaxed text-muted-foreground">
                      <span className="font-mono">{fmtRupees(delta)}</span> more, a berth is guaranteed
                    </p>
                  ) : delta < 0 ? (
                    <p className="text-[12px] leading-relaxed text-success">
                      and <span className="font-mono">{fmtRupees(-delta)}</span> cheaper than direct
                    </p>
                  ) : null}
                </div>
              ) : null}

              {route.honest ? (
                <div>
                  <p className="mt-3 text-[12.5px] leading-relaxed text-muted-foreground">{route.honest.body}</p>
                  <p className="mt-1.5 font-mono text-[11px] leading-relaxed text-muted-foreground/70">
                    {route.honest.statLine}
                  </p>
                </div>
              ) : null}

              {route.footnote ? (
                <p className="mt-2.5 text-[11px] leading-snug text-muted-foreground/75">{route.footnote}</p>
              ) : null}

              <div className="mt-auto border-t border-dashed border-border/75 pt-4">
                <button
                  type="button"
                  onClick={() => onRunPreset(route.id)}
                  className="cta-sheen flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-secondary/65 px-4 py-2.5 text-[13px] font-semibold text-foreground transition-colors hover:border-primary/35 hover:bg-primary hover:text-primary-foreground"
                >
                  Run this search
                  <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                </button>
              </div>
            </motion.article>
          );
        })}
      </div>

      <p className="mt-3 text-center text-[11px] leading-relaxed text-muted-foreground">
        All four run the real engine — statuses, call budget and elapsed time are whatever the agent actually finds.
      </p>
    </section>
  );
}
