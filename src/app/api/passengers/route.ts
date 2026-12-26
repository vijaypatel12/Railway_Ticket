import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CreatePassengerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
  age: z.coerce.number().int().min(1, "Age must be 1–120.").max(120, "Age must be 1–120."),
  gender: z.enum(["Male", "Female", "Transgender"]),
  berthPreference: z
    .enum(["NO_PREF", "LB", "MB", "UB", "SL", "SU", "WS"])
    .default("NO_PREF"),
  idType: z
    .enum(["Aadhaar", "PAN", "Voter ID", "Passport", "Driving License"])
    .default("Aadhaar"),
  idLast4: z
    .string()
    .trim()
    .regex(/^\d{0,4}$/, "Enter up to 4 digits only.")
    .default(""),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const passengers = await db.masterPassenger.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ passengers });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = CreatePassengerSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid passenger details." },
      { status: 400 }
    );
  }

  const passenger = await db.masterPassenger.create({
    data: {
      userId: user.id,
      ...parsed.data,
    },
  });

  return NextResponse.json({ passenger }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const id = (new URL(req.url).searchParams.get("id") ?? "").trim();
  if (!id) {
    return NextResponse.json({ error: "Passenger id is required." }, { status: 400 });
  }

  const deleted = await db.masterPassenger.deleteMany({
    where: { id, userId: user.id },
  });

  if (deleted.count === 0) {
    return NextResponse.json({ error: "Passenger not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
