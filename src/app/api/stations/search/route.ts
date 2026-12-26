import { NextRequest, NextResponse } from "next/server";
import { railRadarSearchStations } from "@/lib/api/live-railway";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/* GET /api/stations/search?q=pipariya — live Indian Railways station search */
export async function GET(req: NextRequest) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim();
  if (q.length < 2) {
    return NextResponse.json({ stations: [], source: "none" });
  }

  const rows = await railRadarSearchStations(q);
  const stations = rows.map((r) => ({
    code: r.code.toUpperCase(),
    name: r.name,
    state: r.city ?? undefined,
  }));

  return NextResponse.json({
    stations,
    source: stations.length > 0 ? "railradar" : "empty",
  });
}
