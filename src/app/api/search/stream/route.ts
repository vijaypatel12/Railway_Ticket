import { NextRequest } from "next/server";
import {
  backendSearch,
  buildTraceEvents,
  paramsFromUrl,
  type TraceStep,
} from "@/lib/api/train-backend";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/search/stream?from=&to=&date=&class=&quota=&train=
 * Server-Sent Events, emitted from a real run of the Python agent backend:
 *   direct_check | route_graph_loaded | quota_filter | probe_started |
 *   probe_result | pair_match | done | error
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
    return eventStream([{ at: 0, name: "error", data: out.error }], req);
  }

  // "slow" is the footer's demo trigger: the same real result, paced out.
  const leadIn = params.scenario === "slow" ? 2600 : 0;
  return eventStream(buildTraceEvents(out.result, out.body), req, leadIn);
}
