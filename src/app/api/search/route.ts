import { NextRequest, NextResponse } from "next/server";
import { backendSearch, paramsFromUrl } from "@/lib/api/train-backend";
import { runLiveSplitAgent } from "@/lib/api/live-split-agent";
import { computeSearch } from "@/mocks/engine";
import { SearchParamsSchema } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/* POST /api/search — Python backend -> live RailRadar+irctc.dev split agent -> mock fallback */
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
      const mock = await computeSearch(parsed.data);
      if (mock.result) {
        return NextResponse.json({
          ...mock.result,
          stats: { ...mock.result.stats, dataSource: "demo" },
        });
      }
      return NextResponse.json(mock.error, { status: mock.status });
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
      const mock = await computeSearch(params);
      if (mock.result) {
        return NextResponse.json({
          ...mock.result,
          stats: { ...mock.result.stats, dataSource: "demo" },
        });
      }
      return NextResponse.json(mock.error, { status: mock.status });
    }
    return NextResponse.json(out.error, { status: out.status });
  }
  return NextResponse.json(out.result);
}
