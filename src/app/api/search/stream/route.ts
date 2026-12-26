import { NextRequest } from "next/server";
import {
  backendSearch,
  buildTraceEvents,
  paramsFromUrl,
  type TraceStep,
} from "@/lib/api/train-backend";
import { runLiveSplitAgent } from "@/lib/api/live-split-agent";
import { getConfiguredKeyCounts } from "@/lib/api/live-railway";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/search/stream?from=&to=&date=&class=&quota=&train=
 * Server-Sent Events: Python backend when reachable, otherwise live
 * RailRadar + irctc.dev split-ticket agent. Returns an honest error if
 * neither live source is available (never emits fake inventory).
 */

const encoder = new TextEncoder();

function eventStream(steps: TraceStep[], req: NextRequest, leadInMs = 0): Response {
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const t0 = Date.now();
      const sleep = (ms: number) =>
        new Promise<void>((resolve) => {
          const id = setTimeout(resolve, ms);
          req.signal.addEventListener(
            "abort",
            () => {
              clearTimeout(id);
              resolve();
            },
            { once: true }
          );
        });

      if (leadInMs > 0) await sleep(leadInMs);
      try {
        for (const step of steps) {
          const wait = leadInMs + step.at - (Date.now() - t0);
          if (wait > 0) await sleep(wait);
          if (req.signal.aborted) break;
          controller.enqueue(
            encoder.encode(`event: ${step.name}\ndata: ${JSON.stringify(step.data)}\n\n`)
          );
        }
      } catch {
        // client vanished mid-flight
      } finally {
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

export async function GET(req: NextRequest) {
  const params = paramsFromUrl(new URL(req.url));

  const out = await backendSearch(params);
  if (!out.ok) {
    if (out.error.code === "BACKEND_OFFLINE") {
      const live = await runLiveSplitAgent(params);
      if (live) {
        return eventStream(live.trace, req);
      }
      const counts = getConfiguredKeyCounts();
      const missing: string[] = [];
      if (counts.irctc === 0) missing.push("IRCTC_API_KEY");
      if (counts.railradar === 0) missing.push("RAILRADAR_API_KEY");
      const msg =
        missing.length > 0
          ? `Missing server environment variable(s): ${missing.join(", ")}. Check exact ALL-CAPS spelling in your Render Environment settings.`
          : "Could not load the live route schedule or seat availability for this train right now. Please retry in a moment.";
      return eventStream(
        [
          {
            at: 0,
            name: "error",
            data: {
              code: missing.length > 0 ? "LIVE_API_NOT_CONFIGURED" : "UPSTREAM_UNAVAILABLE",
              message: msg,
            },
          },
        ],
        req
      );
    }
    return eventStream([{ at: 0, name: "error", data: out.error }], req);
  }

  // "slow" is the footer's demo trigger: the same real result, paced out.
  const leadIn = params.scenario === "slow" ? 2600 : 0;
  return eventStream(buildTraceEvents(out.result, out.body), req, leadIn);
}
