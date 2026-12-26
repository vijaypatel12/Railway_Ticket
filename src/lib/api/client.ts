import {
  STREAM_EVENT_NAMES,
  STREAM_EVENT_SCHEMAS,
  type SearchApiError,
  type SearchParams,
  type SearchResult,
  type StreamEventName,
} from "@/lib/types";

/* The simulated-data badge is opt-in; searches use the same-origin API routes. */
export const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK === "true";
export const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "";

export function buildStreamUrl(params: SearchParams): string {
  const q = new URLSearchParams({
    from: params.from,
    to: params.to,
    date: params.date,
    class: params.class,
    quota: params.quota ?? "GN",
  });
  if (params.train) q.set("train", params.train);
  if (params.scenario) q.set("scenario", params.scenario);
  return `${API_BASE}/api/search/stream?${q.toString()}`;
}

export class ApiError extends Error {
  code: string;
  status?: number;
  retryAfterMs?: number;
  constructor(err: SearchApiError, status?: number) {
    super(err.message);
    this.code = err.code;
    this.status = status;
    this.retryAfterMs = err.retryAfterMs;
  }
}

/** POST /api/search — snapshot fallback when streaming is unavailable. */
export async function searchOnce(params: SearchParams): Promise<SearchResult> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/search`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    });
  } catch {
    throw new ApiError({ code: "NETWORK", message: "Could not reach the search API." });
  }
  const body = (await res.json().catch(() => null)) as unknown;
  if (!res.ok) {
    const err = (body ?? {}) as SearchApiError;
    throw new ApiError(
      { code: err.code ?? "UNKNOWN", message: err.message ?? "Search failed.", retryAfterMs: err.retryAfterMs },
      res.status
    );
  }
  const { SearchResultSchema } = await import("@/lib/types");
  const parsed = SearchResultSchema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError({ code: "BAD_PAYLOAD", message: "The search response failed validation." });
  }
  return parsed.data;
}

/* ---- SSE subscription ----------------------------------------------------- */

export interface StreamHandlers {
  onEvent: (name: StreamEventName, data: unknown) => void;
  /** transport-level failure (before `done`); receiver decides fallback */
  onTransportError: () => void;
}

/** Opens an EventSource, validates each named event, returns a closer. */
export function subscribeToStream(params: SearchParams, handlers: StreamHandlers): () => void {
  const es = new EventSource(buildStreamUrl(params));

  const listeners: Array<[string, EventListener]> = [];
  for (const name of STREAM_EVENT_NAMES) {
    const fn = ((raw: MessageEvent<string>) => {
      let data: unknown;
      try {
        data = JSON.parse(raw.data);
      } catch {
        return;
      }
      const schema = STREAM_EVENT_SCHEMAS[name];
      const parsed = schema.safeParse(data);
      if (parsed.success) handlers.onEvent(name, parsed.data);
    }) as EventListener;
    es.addEventListener(name, fn);
    listeners.push([name, fn]);
  }

  es.onerror = () => {
    // A clean end (done/error received) lets the server close the stream and
    // EventSource fires onerror while trying to reconnect — the hook closes
    // the source on terminal events, so this only surfaces real failures.
    handlers.onTransportError();
    es.close();
  };

  return () => {
    for (const [name, fn] of listeners) es.removeEventListener(name, fn);
    es.onerror = null;
    es.close();
  };
}
