import { z } from "zod";

/* ---------------------------------------------------------------------------
   Data contract (mirrors the FastAPI agent backend; the mock layer in
   src/mocks/engine.ts speaks the exact same language)
--------------------------------------------------------------------------- */

export const AvailabilitySchema = z.enum(["CNF", "RAC", "WL", "REGRET"]);
export type Availability = z.infer<typeof AvailabilitySchema>;

const hm = /^\d{2}:\d{2}$/;

export const LegSchema = z.object({
  trainNo: z.string().min(1),
  from: z.string().min(1),
  to: z.string().min(1),
  departTime: z.string().regex(hm),
  departDayOffset: z.number().int(),
  arriveTime: z.string().regex(hm),
  arriveDayOffset: z.number().int(),
  status: AvailabilitySchema,
  count: z.number().int().optional(),
  fare: z.number(),
});
export type Leg = z.infer<typeof LegSchema>;

export const SplitOptionSchema = z.object({
  trainNo: z.string().min(1),
  trainName: z.string().min(1),
  legs: z.tuple([LegSchema, LegSchema]),
  junction: z.object({
    code: z.string().min(1),
    name: z.string().min(1),
    haltMin: z.number().int().nonnegative(),
  }),
  totalFare: z.number().nonnegative(),
  totalDurationMin: z.number().int().nonnegative(),
  fetchedAt: z.string(),
});
export type SplitOption = z.infer<typeof SplitOptionSchema>;

export const DirectOptionSchema = z.object({
  trainNo: z.string().min(1),
  trainName: z.string().min(1),
  status: AvailabilitySchema,
  count: z.number().int().optional(),
  fare: z.number().nonnegative(),
  departTime: z.string().regex(hm),
  departDayOffset: z.number().int().default(0),
  arriveTime: z.string().regex(hm),
  arriveDayOffset: z.number().int().default(0),
});
export type DirectOption = z.infer<typeof DirectOptionSchema>;

export const SearchStatsSchema = z.object({
  naiveCalls: z.number().int().nonnegative(),
  liveCalls: z.number().int().nonnegative(),
  skipped: z.number().int().nonnegative(),
  cacheHit: z.boolean(),
  elapsedMs: z.number().nonnegative(),
  cacheAgeMs: z.number().int().nonnegative().optional(),
  /** where the availability numbers came from (backend live feed vs sandbox) */
  dataSource: z.enum(["live", "mixed", "demo"]).optional(),
});
export type SearchStats = z.infer<typeof SearchStatsSchema>;

export const NearbyStationSchema = z.object({
  code: z.string(),
  name: z.string(),
  note: z.string(),
  /** which end of the journey this alternative replaces */
  replace: z.enum(["from", "to"]).default("from"),
});

export const SearchResultSchema = z.object({
  direct: DirectOptionSchema,
  splits: z.array(SplitOptionSchema),
  stats: SearchStatsSchema,
  reason: z.string().optional(),
  alternatives: z
    .object({
      dates: z.array(z.string()).optional(),
      nearby: z.array(NearbyStationSchema).optional(),
    })
    .optional(),
});
export type SearchResult = z.infer<typeof SearchResultSchema>;

/* --- Search params ------------------------------------------------------- */

export const TravelClassSchema = z.enum(["SL", "3A", "2A", "1A"]);
export type TravelClass = z.infer<typeof TravelClassSchema>;

/** IRCTC booking quota pool the search is priced against. */
export const QuotaSchema = z.enum(["GN", "LD", "TQ"]);
export type Quota = z.infer<typeof QuotaSchema>;

export const ScenarioSchema = z.enum(["slow", "error", "ratelimit"]);
export type Scenario = z.infer<typeof ScenarioSchema>;

export const SearchParamsSchema = z.object({
  from: z.string().trim().min(1, { error: "Origin station is required." }).transform((v) => v.toUpperCase()),
  to: z.string().trim().min(1, { error: "Destination station is required." }).transform((v) => v.toUpperCase()),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Date must be in YYYY-MM-DD format." }),
  class: TravelClassSchema.default("SL"),
  quota: QuotaSchema.optional().default("GN"),
  train: z
    .string()
    .trim()
    .regex(/^\d{1,5}$/, { error: "Train number must be 1–5 digits." })
    .optional(),
  scenario: ScenarioSchema.optional(),
});

export interface SearchParams {
  from: string; // station code, e.g. "BPL"
  to: string; // station code, e.g. "CSMT"
  date: string; // yyyy-mm-dd (never a past date)
  class: TravelClass;
  quota?: Quota; // GN (default) / LD ladies / TQ tatkal
  train?: string; // optional train-number filter
  scenario?: Scenario; // mock-only demo triggers
}

/* --- SSE event payloads (GET /api/search/stream) ------------------------- */

export const DirectCheckPayloadSchema = z.object({
  trainNo: z.string(),
  trainName: z.string(),
  status: AvailabilitySchema,
  count: z.number().int().optional(),
  /** true when the trace is replayed from cache (not a live call) */
  replay: z.boolean().optional(),
});
export type DirectCheckPayload = z.infer<typeof DirectCheckPayloadSchema>;

export const RouteGraphPayloadSchema = z.object({
  stops: z.number().int().positive(),
});
export type RouteGraphPayload = z.infer<typeof RouteGraphPayloadSchema>;

export const QuotaFilterPayloadSchema = z.object({
  candidates: z.array(z.object({ code: z.string(), name: z.string() })),
  skipped: z.number().int().nonnegative(),
});
export type QuotaFilterPayload = z.infer<typeof QuotaFilterPayloadSchema>;

export const ProbeStartedPayloadSchema = z.object({
  station: z.string(),
});
export type ProbeStartedPayload = z.infer<typeof ProbeStartedPayloadSchema>;

export const ProbeResultPayloadSchema = z.object({
  station: z.string(),
  status: AvailabilitySchema,
  count: z.number().int().optional(),
  /** true when the trace is replayed from cache (not a live call) */
  replay: z.boolean().optional(),
});
export type ProbeResultPayload = z.infer<typeof ProbeResultPayloadSchema>;

export const PairMatchPayloadSchema = z.object({
  leg1: LegSchema,
  leg2: LegSchema,
});
export type PairMatchPayload = z.infer<typeof PairMatchPayloadSchema>;

export const DonePayloadSchema = z.object({ result: SearchResultSchema });
export type DonePayload = z.infer<typeof DonePayloadSchema>;

export interface ErrorPayload {
  code: string;
  message: string;
  retryAfterMs?: number;
}

export const ErrorPayloadSchema = z.object({
  code: z.string(),
  message: z.string(),
  retryAfterMs: z.number().int().positive().optional(),
});

/* SSE event name -> schema mapping used by the client parser */
export const STREAM_EVENT_SCHEMAS = {
  direct_check: DirectCheckPayloadSchema,
  route_graph_loaded: RouteGraphPayloadSchema,
  quota_filter: QuotaFilterPayloadSchema,
  probe_started: ProbeStartedPayloadSchema,
  probe_result: ProbeResultPayloadSchema,
  pair_match: PairMatchPayloadSchema,
  done: DonePayloadSchema,
  error: ErrorPayloadSchema,
} as const;

export type StreamEventName = keyof typeof STREAM_EVENT_SCHEMAS;
export const STREAM_EVENT_NAMES = Object.keys(STREAM_EVENT_SCHEMAS) as StreamEventName[];

export type StreamEvent =
  | { type: "direct_check"; at: number; payload: DirectCheckPayload }
  | { type: "route_graph_loaded"; at: number; payload: RouteGraphPayload }
  | { type: "quota_filter"; at: number; payload: QuotaFilterPayload }
  | { type: "probe_started"; at: number; payload: ProbeStartedPayload }
  | { type: "probe_result"; at: number; payload: ProbeResultPayload }
  | { type: "pair_match"; at: number; payload: PairMatchPayload }
  | { type: "done"; at: number; payload: DonePayload }
  | { type: "error"; at: number; payload: ErrorPayload };

export interface SearchApiError {
  code: string;
  message: string;
  retryAfterMs?: number;
}
