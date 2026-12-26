import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db, ensureDbReady } from "@/lib/db";
import { getConfiguredKeyCounts, railRadarSearchStations } from "@/lib/api/live-railway";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/* Safe zero-secret health endpoint — NEVER exposes API key values. */
export async function GET() {
  const counts = getConfiguredKeyCounts();

  let railradarReachable = false;
  if (counts.railradar > 0) {
    const sample = await railRadarSearchStations("pipariya").catch(() => []);
    railradarReachable = sample.length > 0;
  }

  let dbReady = false;
  let dbErrorCode: string | null = null;
  try {
    await ensureDbReady();
    await db.user.count();
    dbReady = true;
  } catch (err) {
    dbErrorCode =
      err instanceof Prisma.PrismaClientKnownRequestError
        ? err.code
        : err instanceof Error
          ? err.name
          : "UNKNOWN";
  }

  return NextResponse.json({
    ok: true,
    dbReady,
    ...(dbErrorCode ? { dbErrorCode } : {}),
    irctcConfigured: counts.irctc > 0,
    irctcKeyCount: counts.irctc,
    railradarConfigured: counts.railradar > 0,
    railradarKeyCount: counts.railradar,
    railradarReachable,
  });
}
