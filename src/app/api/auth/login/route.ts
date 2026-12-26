import { NextResponse } from "next/server";
import { db, ensureDbReady } from "@/lib/db";
import {
  attachSessionCookie,
  createSession,
  isSecureRequest,
  toSafeUser,
  verifyPassword,
} from "@/lib/auth";
import { firstFieldError, LoginSchema, normalizeEmail, normalizeMobile } from "@/lib/auth-schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;
    return NextResponse.json(
      { error: firstFieldError(fieldErrors, "Please enter your credentials."), fieldErrors },
      { status: 400 }
    );
  }

  const { identifier, password } = parsed.data;
  const looksLikeEmail = identifier.includes("@");

  try {
    await ensureDbReady();
    const user = await db.user.findUnique({
      where: looksLikeEmail
        ? { email: normalizeEmail(identifier) }
        : { mobile: normalizeMobile(identifier) },
    });

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Invalid email/mobile or password. Please try again." },
        { status: 401 }
      );
    }

    const { token, expiresAt } = await createSession(user.id);
    const res = NextResponse.json({ user: toSafeUser(user) }, { status: 200 });
    attachSessionCookie(res, token, expiresAt, isSecureRequest(req));
    return res;
  } catch (err) {
    console.error("[auth/login]", err);
    return NextResponse.json(
      { error: "Could not sign you in right now. Please try again." },
      { status: 500 }
    );
  }
}
