import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { todayISO } from "@/lib/format";
import type { FullQuota } from "@/lib/rail-rules";
import { searchLiveTrains } from "@/lib/api/live-search-service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const QuerySchema = z.object({
  from: z.string().trim().min(1, "Origin station is required.").transform((s) => s.toUpperCase()),
  to: z.string().trim().min(1, "Destination station is required.").transform((s) => s.toUpperCase()),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD.")
    .optional(),
  quota: z.enum(["GN", "LD", "TQ", "SS", "PT"]).optional().default("GN"),
  filter: z.enum(["date", "all"]).optional().default("all"),
});

/* GET /api/trains?from=PPI&to=JBP&date=2026-12-30&quota=GN&filter=all */
export async function GET(req: NextRequest) {
  const sp = new URL(req.url).searchParams;
  const parsed = QuerySchema.safeParse({
    from: sp.get("from") ?? "",
    to: sp.get("to") ?? "",
    date: sp.get("date") ?? todayISO(),
    quota: (sp.get("quota") ?? "GN").toUpperCase(),
    filter: sp.get("filter") ?? "all",
  });

  if (!parsed.success) {
    return NextResponse.json(
      { code: "VALIDATION", message: parsed.error.issues[0]?.message ?? "Invalid search params." },
      { status: 400 }
    );
  }

  if (parsed.data.from === parsed.data.to) {
    return NextResponse.json(
      { code: "VALIDATION", message: "Start station and destination cannot be the same." },
      { status: 400 }
    );
  }

  const data = await searchLiveTrains({
    from: parsed.data.from,
    to: parsed.data.to,
    date: parsed.data.date ?? todayISO(),
    quota: parsed.data.quota as FullQuota,
    filterMode: parsed.data.filter,
  });

  if (!data) {
    return NextResponse.json(
      {
        code: "LIVE_API_NOT_CONFIGURED",
        message:
          "Live railway APIs are unavailable right now. Please configure IRCTC_API_KEY and RAILRADAR_API_KEY on the server, or retry shortly.",
      },
      { status: 503 }
    );
  }

  return NextResponse.json(data);
}
