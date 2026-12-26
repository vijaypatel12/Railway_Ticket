import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db, ensureDbReady } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CreateTransactionSchema = z.object({
  tripId: z.string().trim().min(1).optional().nullable(),
  type: z.enum(["FAILED_PAYMENT", "FOOD_ORDER", "TDR", "REFUND", "BOOKING_PAYMENT"]),
  refNo: z.string().trim().min(3).max(60).optional(),
  title: z.string().trim().min(2).max(160),
  subtitle: z.string().max(400).optional().default(""),
  amount: z.number().nonnegative().default(0),
  status: z
    .enum([
      "SUCCESS_DEMO",
      "FAILED_DEMO",
      "PROCESSED_DEMO",
      "UNDER_REVIEW_DEMO",
      "CANCELLED_DEMO",
    ])
    .optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
});

function makeRef(prefix: string): string {
  return `DEMO-${prefix}-${Math.floor(100000 + Math.random() * 899999)}`;
}

function defaultStatusForType(type: z.infer<typeof CreateTransactionSchema>["type"]): string {
  switch (type) {
    case "FAILED_PAYMENT":
      return "FAILED_DEMO";
    case "TDR":
      return "UNDER_REVIEW_DEMO";
    case "REFUND":
      return "PROCESSED_DEMO";
    case "FOOD_ORDER":
    case "BOOKING_PAYMENT":
    default:
      return "SUCCESS_DEMO";
  }
}

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  await ensureDbReady();

  const typeFilter = (new URL(req.url).searchParams.get("type") ?? "").trim();
  const records = await db.transactionRecord.findMany({
    where: {
      userId: user.id,
      ...(typeFilter ? { type: typeFilter } : {}),
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    transactions: records.map((r) => ({
      id: r.id,
      tripId: r.tripId,
      type: r.type,
      refNo: r.refNo,
      title: r.title,
      subtitle: r.subtitle,
      amount: r.amount,
      status: r.status,
      meta: (() => {
        try {
          return JSON.parse(r.metaJson);
        } catch {
          return {};
        }
      })(),
      createdAt: r.createdAt,
    })),
  });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "Please log in to save transactions in your profile." },
      { status: 401 }
    );
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = CreateTransactionSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid transaction data." },
      { status: 400 }
    );
  }

  await ensureDbReady();
  const d = parsed.data;
  const prefix =
    d.type === "FOOD_ORDER"
      ? "FOOD"
      : d.type === "TDR"
        ? "TDR"
        : d.type === "REFUND"
          ? "REF"
          : d.type === "FAILED_PAYMENT"
            ? "FAIL"
            : "TXN";

  const record = await db.transactionRecord.create({
    data: {
      userId: user.id,
      tripId: d.tripId ?? null,
      type: d.type,
      refNo: d.refNo ?? makeRef(prefix),
      title: d.title,
      subtitle: d.subtitle,
      amount: Math.round(d.amount * 100) / 100,
      status: d.status ?? defaultStatusForType(d.type),
      metaJson: JSON.stringify(d.meta ?? {}),
    },
  });

  // Filing a demo TDR automatically logs an under-review refund entry too so both tabs stay connected
  let refundRecord: Record<string, unknown> | null = null;
  if (d.type === "TDR") {
    const createdRefund = await db.transactionRecord.create({
      data: {
        userId: user.id,
        tripId: d.tripId ?? null,
        type: "REFUND",
        refNo: makeRef("REF"),
        title: `TDR Refund Claim · ${d.title}`,
        subtitle: `Linked to ${record.refNo} · ${d.subtitle || "Subject to demo review"}`,
        amount: Math.round(d.amount * 100) / 100,
        status: "UNDER_REVIEW_DEMO",
        metaJson: JSON.stringify({
          source: "TDR",
          tdrRef: record.refNo,
          originalFare: d.amount,
          deduction: 0,
          refundAmount: d.amount,
        }),
      },
    });
    refundRecord = {
      ...createdRefund,
      meta: (() => {
        try {
          return JSON.parse(createdRefund.metaJson);
        } catch {
          return {};
        }
      })(),
    };
  }

  return NextResponse.json(
    {
      transaction: { ...record, meta: d.meta ?? {} },
      refundTransaction: refundRecord,
    },
    { status: 201 }
  );
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const id = (new URL(req.url).searchParams.get("id") ?? "").trim();
  if (!id) {
    return NextResponse.json({ error: "Transaction id is required." }, { status: 400 });
  }

  await ensureDbReady();
  const deleted = await db.transactionRecord.deleteMany({
    where: { id, userId: user.id },
  });

  if (deleted.count === 0) {
    return NextResponse.json({ error: "Record not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
