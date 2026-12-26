import { NextResponse } from "next/server";
import { clearSessionCookie, destroyCurrentSession, isSecureRequest } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  await destroyCurrentSession();
  const res = NextResponse.json({ ok: true }, { status: 200 });
  clearSessionCookie(res, isSecureRequest(req));
  return res;
}
