import { NextResponse } from "next/server";
import { railRadarSearchStations } from "@/lib/api/live-railway";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/* Safe zero-secret health endpoint — NEVER exposes API key values. */
export async function GET() {
  const irctcKeys = (process.env.IRCTC_API_KEY ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const railradarKeys = (process.env.RAILRADAR_API_KEY ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  let railradarReachable = false;
  if (railradarKeys.length > 0) {
    const sample = await railRadarSearchStations("pipariya").catch(() => []);
    railradarReachable = sample.length > 0;
  }

  return NextResponse.json({
    ok: true,
    irctcConfigured: irctcKeys.length > 0,
    irctcKeyCount: irctcKeys.length,
    railradarConfigured: railradarKeys.length > 0,
    railradarKeyCount: railradarKeys.length,
    railradarReachable,
  });
}
