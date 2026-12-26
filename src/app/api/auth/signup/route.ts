import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db, ensureDbReady } from "@/lib/db";
import {
  attachSessionCookie,
  createSession,
  hashPassword,
  isSecureRequest,
  toSafeUser,
} from "@/lib/auth";
import { firstFieldError, SignupSchema } from "@/lib/auth-schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = SignupSchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;
    return NextResponse.json(
      { error: firstFieldError(fieldErrors, "Please check the highlighted fields."), fieldErrors },
      { status: 400 }
    );
  }

  const { name, email, mobile, password } = parsed.data;

  try {
    await ensureDbReady();
    const existing = await db.user.findFirst({
      where: {
        OR: [{ email }, { mobile }],
      },
      select: { email: true, mobile: true },
    });

    if (existing) {
      if (existing.email === email) {
        return NextResponse.json(
          {
            error: "An account with this email already exists. Please log in instead.",
            fieldErrors: { email: ["This email is already registered."] },
          },
          { status: 409 }
        );
      }
      return NextResponse.json(
        {
          error: "An account with this mobile number already exists. Please log in instead.",
          fieldErrors: { mobile: ["This mobile number is already registered."] },
        },
        { status: 409 }
      );
    }

    const user = await db.user.create({
      data: {
        name,
        email,
        mobile,
        passwordHash: hashPassword(password),
      },
    });

    const { token, expiresAt } = await createSession(user.id);
    const res = NextResponse.json({ user: toSafeUser(user) }, { status: 201 });
    attachSessionCookie(res, token, expiresAt, isSecureRequest(req));
    return res;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return NextResponse.json(
        { error: "An account with this email or mobile number already exists. Please log in instead." },
        { status: 409 }
      );
    }
    console.error("[auth/signup]", err);
    return NextResponse.json(
      { error: "Could not create your account right now. Please try again." },
      { status: 500 }
    );
  }
}
