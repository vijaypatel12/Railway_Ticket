import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PassengerEntrySchema = z.object({
  name: z.string().trim().min(2).max(80),
  age: z.number().int().min(1).max(120),
  gender: z.enum(["Male", "Female", "Transgender"]),
  berthPreference: z.string().default("NO_PREF"),
  fareType: z.string().default("FULL"),
});

const CreateTripSchema = z.object({
  trainNo: z.string().trim().min(1).max(10),
  trainName: z.string().trim().min(1).max(120),
  fromCode: z.string().trim().min(1).max(10),
  fromName: z.string().trim().min(1).max(100),
  boardingCode: z.string().trim().min(1).max(10),
  boardingName: z.string().trim().min(1).max(100),
  toCode: z.string().trim().min(1).max(10),
  toName: z.string().trim().min(1).max(100),
  journeyDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  departTime: z.string().trim().min(1).max(20),
  arriveTime: z.string().trim().min(1).max(20),
  travelClass: z.string().trim().min(1).max(5),
  quota: z.string().trim().min(1).max(5),
  isSplit: z.boolean().default(false),
  splitSummary: z.string().max(300).optional().nullable(),
  passengers: z.array(PassengerEntrySchema).min(1).max(6),
  contactMobile: z.string().regex(/^\d{10}$/, "Enter a valid 10-digit mobile number."),
  contactEmail: z.string().email().optional().or(z.literal("")),
  insuranceOpted: z.boolean().default(false),
  estimatedTotal: z.number().nonnegative(),
  gstTotal: z.number().nonnegative().default(0),
  status: z
    .enum(["PLANNED", "DEMO_BOOKED", "REDIRECTED_TO_IRCTC", "ARCHIVED"])
    .default("PLANNED"),
});

const PatchTripSchema = z.object({
  id: z.string().trim().min(1),
  status: z.enum(["PLANNED", "DEMO_BOOKED", "REDIRECTED_TO_IRCTC", "ARCHIVED"]),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const trips = await db.savedTrip.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    trips: trips.map((t) => ({
      ...t,
      passengers: (() => {
        try {
          return JSON.parse(t.passengersJson);
        } catch {
          return [];
        }
      })(),
    })),
  });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "Please log in to save trip plans to your dashboard." },
      { status: 401 }
    );
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = CreateTripSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid trip data." },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const trip = await db.savedTrip.create({
    data: {
      userId: user.id,
      trainNo: d.trainNo,
      trainName: d.trainName,
      fromCode: d.fromCode,
      fromName: d.fromName,
      boardingCode: d.boardingCode,
      boardingName: d.boardingName,
      toCode: d.toCode,
      toName: d.toName,
      journeyDate: d.journeyDate,
      departTime: d.departTime,
      arriveTime: d.arriveTime,
      travelClass: d.travelClass,
      quota: d.quota,
      isSplit: d.isSplit,
      splitSummary: d.splitSummary ?? null,
      passengersJson: JSON.stringify(d.passengers),
      contactMobile: d.contactMobile,
      contactEmail: d.contactEmail ?? "",
      insuranceOpted: d.insuranceOpted,
      estimatedTotal: d.estimatedTotal,
      gstTotal: d.gstTotal,
      status: d.status,
    },
  });

  return NextResponse.json(
    { trip: { ...trip, passengers: d.passengers } },
    { status: 201 }
  );
}

export async function PATCH(req: NextRequest) {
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

  const parsed = PatchTripSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
  }

  const updated = await db.savedTrip.updateMany({
    where: { id: parsed.data.id, userId: user.id },
    data: { status: parsed.data.status },
  });

  if (updated.count === 0) {
    return NextResponse.json({ error: "Trip not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const id = (new URL(req.url).searchParams.get("id") ?? "").trim();
  if (!id) {
    return NextResponse.json({ error: "Trip id is required." }, { status: 400 });
  }

  const deleted = await db.savedTrip.deleteMany({
    where: { id, userId: user.id },
  });

  if (deleted.count === 0) {
    return NextResponse.json({ error: "Trip not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
