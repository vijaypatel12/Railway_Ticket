import { NextRequest, NextResponse } from "next/server";
import { backendSearch, paramsFromUrl } from "@/lib/api/train-backend";
import { runLiveSplitAgent } from "@/lib/api/live-split-agent";
import { SearchParamsSchema } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/* POST /api/search — Python backend -> live RailRadar+irctc.dev split agent (no fake inventory) */
export async function POST(req: NextRequest) {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ code: "VALIDATION", message: "Malformed request body." }, { status: 400 });
  }

  const parsed = SearchParamsSchema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0]?.message ?? "Invalid search parameters.";
    return NextResponse.json({ code: "VALIDATION", message: first }, { status: 400 });
  }

  const out = await backendSearch(parsed.data);
  if (!out.ok) {
    if (out.error.code === "BACKEND_OFFLINE") {
      const live = await runLiveSplitAgent(parsed.data);
      if (live) return NextResponse.json(live.result);
      return NextResponse.json(
        {
          code: "LIVE_API_NOT_CONFIGURED",
          message:
            "Live railway data is unavailable. Configure IRCTC_API_KEY and RAILRADAR_API_KEY on the server to run real split-ticket checks.",
        },
        { status: 503 }
      );
    }
    return NextResponse.json(out.error, { status: out.status });
  }
  return NextResponse.json(out.result);
}

export async function GET(req: NextRequest) {
  const params = paramsFromUrl(new URL(req.url));
  const out = await backendSearch(params);
  if (!out.ok) {
    if (out.error.code === "BACKEND_OFFLINE") {
      const live = await runLiveSplitAgent(params);
      if (live) return NextResponse.json(live.result);
      return NextResponse.json(
        {
          code: "LIVE_API_NOT_CONFIGURED",
          message:
            "Live railway data is unavailable. Configure IRCTC_API_KEY and RAILRADAR_API_KEY on the server to run real split-ticket checks.",
        },
        { status: 503 }
      );
    }
    return NextResponse.json(out.error, { status: out.status });
  }
  return NextResponse.json(out.result);
}
