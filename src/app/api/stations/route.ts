import { NextResponse } from "next/server";
import { STATIONS } from "@/data/stations";
import { BACKEND_BASE } from "@/lib/api/train-backend";

/* ---------------------------------------------------------------------------
   Full Indian Railways station catalog for the From/To autocomplete.

   The Python agent backend already publishes every station it knows
   (GET /api/stations on the FastAPI server, ~9k records). The browser must
   never talk to it directly, so this route proxies it once, trims the payload
   to what the UI renders and caches it:

     { code, name, state }

   The curated list in src/data/stations.ts stays first in the ordering, so an
   empty input keeps showing the familiar major junctions, while typing searches
   the whole network.
--------------------------------------------------------------------------- */

type ApiStation = { code?: string; name?: string; state?: string | null };

export interface CatalogStation {
  code: string;
  name: string;
  state?: string;
}

/* The railway feed files Thane (Maharashtra) as THN; this UI knows it as TNA.
   Both codes reach the backend fine, but a single entry reads better. */
const ALIAS_TO_DISPLAY: Record<string, string> = { THN: "TNA" };

export const revalidate = 3600;

function normaliseName(raw: string): string {
  return raw.replace(/\s+/g, " ").trim();
}

export function mergeCatalog(api: ApiStation[]): CatalogStation[] {
  const seen = new Set<string>();
  const merged: CatalogStation[] = [];

  for (const s of STATIONS) {
    const code = s.code.toUpperCase();
    if (seen.has(code)) continue;
    seen.add(code);
    merged.push({ code: s.code, name: s.name, state: s.state });
  }

  const rest: CatalogStation[] = [];
  for (const raw of api) {
    const code = String(raw?.code ?? "").trim().toUpperCase();
    const name = normaliseName(String(raw?.name ?? ""));
    if (!code || !name) continue;
    const displayCode = ALIAS_TO_DISPLAY[code] ?? code;
    if (seen.has(displayCode) || seen.has(code)) continue;
    seen.add(displayCode);
    seen.add(code);
    rest.push({
      code: displayCode,
      name,
      state: raw?.state ? normaliseName(String(raw.state)) : undefined,
    });
  }

  rest.sort((a, b) => a.name.localeCompare(b.name));
  return merged.concat(rest);
}

export async function GET() {
  let api: ApiStation[] = [];

  try {
    const res = await fetch(`${BACKEND_BASE}/api/stations`, {
      next: { revalidate: 3600 },
      headers: { accept: "application/json" },
    });
    if (res.ok) {
      const data = (await res.json()) as ApiStation[];
      if (Array.isArray(data)) api = data;
    }
  } catch {
    /* backend down — fall back to the curated list below */
  }

  const stations = mergeCatalog(api);

  return NextResponse.json(
    {
      count: stations.length,
      source: api.length > 0 ? "backend" : "fallback",
      stations,
    },
    {
      headers: {
        "cache-control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
      },
    }
  );
}
