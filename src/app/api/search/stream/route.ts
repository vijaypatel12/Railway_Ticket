import { NextRequest } from "next/server";
import {
  backendSearch,
  buildTraceEvents,
  paramsFromUrl,
  type TraceStep,
} from "@/lib/api/train-backend";
import { runLiveSplitAgent } from "@/lib/api/live-split-agent";
import { buildStreamPlan } from "@/mocks/engine";
import type { SearchResult, StreamEventName } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/search/stream?from=&to=&date=&class=&quota=&train=
 * Server-Sent Events: uses the live Python agent backend when reachable, and
 * automatically falls back to the built-in sandbox agent (src/mocks/engine.ts)
 * when the local backend at TRAIN_BACKEND_URL is offline.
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
      // Skip live call only for intentional footer demo scenarios (error/ratelimit)
      if (!params.scenario) {
        const live = await runLiveSplitAgent(params);
        if (live) {
          return eventStream(live.trace, req);
        }
      }
      const plan = buildStreamPlan(params);
      const steps: TraceStep[] = plan.steps.map((s) => {
        if (s.name === "done" && s.data && typeof s.data === "object" && "result" in s.data) {
          const payload = s.data as { result: SearchResult };
          return {
            at: s.at,
            name: s.name as StreamEventName,
            data: {
              result: {
                ...payload.result,
                stats: { ...payload.result.stats, dataSource: "demo" as const },
              },
            },
          };
        }
        return { at: s.at, name: s.name as StreamEventName, data: s.data };
      });
      return eventStream(steps, req);
    }
    return eventStream([{ at: 0, name: "error", data: out.error }], req);
  }

  // "slow" is the footer's demo trigger: the same real result, paced out.
  const leadIn = params.scenario === "slow" ? 2600 : 0;
  return eventStream(buildTraceEvents(out.result, out.body), req, leadIn);
}
