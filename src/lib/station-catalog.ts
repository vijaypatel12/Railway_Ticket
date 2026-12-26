import { STATIONS } from "@/data/stations";

/* ---------------------------------------------------------------------------
   Single source of truth for station code aliases and catalog merging.
   The railway feed files Thane (Maharashtra) as THN; this UI displays TNA.
--------------------------------------------------------------------------- */

export const ALIAS_TO_BACKEND: Record<string, string> = { TNA: "THN" };
export const ALIAS_TO_DISPLAY: Record<string, string> = { THN: "TNA" };

export function toBackendCode(code: string): string {
  const upper = code.toUpperCase();
  return ALIAS_TO_BACKEND[upper] ?? upper;
}

export function toDisplayCode(code: string): string {
  const upper = code.toUpperCase();
  return ALIAS_TO_DISPLAY[upper] ?? upper;
}

export interface ApiStation {
  code?: string;
  name?: string;
  state?: string | null;
}

export interface CatalogStation {
  code: string;
  name: string;
  state?: string;
}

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
    const displayCode = toDisplayCode(code);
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
