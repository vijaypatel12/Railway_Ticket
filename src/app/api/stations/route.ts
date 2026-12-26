import { NextResponse } from "next/server";
import { BACKEND_BASE } from "@/lib/api/train-backend";
import { mergeCatalog, type ApiStation, type CatalogStation } from "@/lib/station-catalog";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/* In-memory cache populated only when the backend responds successfully so a
   temporary backend outage never locks the API to fallback data for an hour. */
const CACHE_TTL_MS = 60 * 60 * 1000;
let cachedStations: { stations: CatalogStation[]; fetchedAt: number } | null = null;

export async function GET() {
  const now = Date.now();
  if (cachedStations && now - cachedStations.fetchedAt < CACHE_TTL_MS) {
    return NextResponse.json(
      {
        count: cachedStations.stations.length,
        source: "backend",
        stations: cachedStations.stations,
      },
      {
        headers: {
          "cache-control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
        },
      }
    );
  }

  let api: ApiStation[] = [];
  try {
    const res = await fetch(`${BACKEND_BASE}/api/stations`, {
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
      headers: { accept: "application/json" },
    });
    if (res.ok) {
      const data = (await res.json()) as ApiStation[];
      if (Array.isArray(data)) api = data;
    }
  } catch {
    /* backend down — return curated fallback list without caching it long-term */
  }

  const stations = mergeCatalog(api);
  const fromBackend = api.length > 0;
  if (fromBackend) {
    cachedStations = { stations, fetchedAt: now };
  }

  return NextResponse.json(
    {
      count: stations.length,
      source: fromBackend ? "backend" : "fallback",
      stations,
    },
    {
      headers: {
        "cache-control": fromBackend
          ? "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400"
          : "no-store",
      },
    }
  );
}
