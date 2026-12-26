import { NextRequest, NextResponse } from "next/server";
import { todayISO } from "@/lib/format";
import type { FullQuota } from "@/lib/rail-rules";
import { fetchLiveTrainDetails } from "@/lib/api/live-search-service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/* GET /api/trains/11061?from=PPI&to=JBP&date=2026-12-30&quota=GN */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ trainNo: string }> }
) {
  const { trainNo } = await context.params;
  const sp = new URL(req.url).searchParams;
  const from = (sp.get("from") ?? "").trim().toUpperCase();
  const to = (sp.get("to") ?? "").trim().toUpperCase();
  const date = (sp.get("date") ?? todayISO()).trim();
  const rawQuota = (sp.get("quota") ?? "GN").trim().toUpperCase();
  const quota: FullQuota = ["GN", "LD", "TQ", "SS", "PT"].includes(rawQuota)
    ? (rawQuota as FullQuota)
    : "GN";

  if (!/^\d{4,5}$/.test(trainNo)) {
    return NextResponse.json({ code: "VALIDATION", message: "Invalid train number." }, { status: 400 });
  }
  if (!from || !to) {
    return NextResponse.json({ code: "VALIDATION", message: "Both from and to are required." }, { status: 400 });
  }

  const live = await fetchLiveTrainDetails({ trainNo, from, to, date, quota });
  if (!live) {
    return NextResponse.json(
      { code: "UPSTREAM_UNAVAILABLE", message: "Could not fetch live details for this train right now." },
      { status: 502 }
    );
  }

  return NextResponse.json(live);
}
