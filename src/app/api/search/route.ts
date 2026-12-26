import { NextRequest, NextResponse } from "next/server";
import { backendSearch, paramsFromBody, paramsFromUrl } from "@/lib/api/train-backend";
import type { SearchParams } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/* POST /api/search — snapshot search, proxied to the Python agent backend. */
export async function POST(req: NextRequest) {
  let body: Partial<SearchParams> = {};
  try {
    body = (await req.json()) as Partial<SearchParams>;
  } catch {
    return NextResponse.json({ code: "VALIDATION", message: "Malformed request body." }, { status: 400 });
  }

  const out = await backendSearch(paramsFromBody(body));
  if (!out.ok) {
    return NextResponse.json(out.error, { status: out.status });
  }
  return NextResponse.json(out.result);
}

export async function GET(req: NextRequest) {
  const out = await backendSearch(paramsFromUrl(new URL(req.url)));
  if (!out.ok) {
    return NextResponse.json(out.error, { status: out.status });
  }
  return NextResponse.json(out.result);
}
