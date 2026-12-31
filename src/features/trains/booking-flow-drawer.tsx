"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Printer,
  QrCode,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserPlus,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { fmtDate, fmtDuration, fmtRupees } from "@/lib/format";
import {
  DEMO_INSURANCE_PER_PAX,
  berthOptionsForClass,
  computeBookingFare,
  fmtRupeesExact,
  type BerthPreference,
  type Gender,
  type PassengerInput,
  type PaymentMode,
} from "@/lib/booking";
import { useAuth } from "@/features/auth/use-auth";
import { useAuthModal } from "@/features/auth/auth-modal-provider";
import type { ClassFareDetail, TrainSearchEntry } from "@/lib/train-catalog";
import type { SplitOption } from "@/lib/types";

type PlannerStep = "passengers" | "review" | "payment" | "ticket";

interface SavedPreset {
  id: string;
  name: string;
  age: number;
  gender: Gender;
  berthPreference: BerthPreference;
}

interface DemoTicketData {
  demoRef: string;
  bookedAt: string;
  savedToDb: boolean;
  paymentMode: PaymentMode;
  paymentRef: string;
  insuranceRef?: string;
}

function makePassenger(seed?: Partial<PassengerInput>): PassengerInput {
  return {
    id: `pax-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: seed?.name ?? "",
    age: seed?.age ?? "",
    gender: seed?.gender ?? "Male",
    berthPreference: seed?.berthPreference ?? "NO_PREF",
    childNeedsBerth: seed?.childNeedsBerth ?? true,
    nationality: seed?.nationality ?? "India",
  };
}

export function BookingFlowDrawer({
  open,
  train,
  initialClassCode,
  splitOption = null,
  journeyDate,
  onClose,
}: {
  open: boolean;
  train: TrainSearchEntry | null;
  initialClassCode?: string;
  splitOption?: SplitOption | null;
  journeyDate: string;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const { openAuthModal } = useAuthModal();
  const defaultClsCode =
    (initialClassCode && train?.classes.some((c) => c.code === initialClassCode)
      ? initialClassCode
      : train?.classes.find((c) => c.code === "SL")?.code ?? train?.classes[0]?.code) ?? "SL";

  const [step, setStep] = useState<PlannerStep>("passengers");
  const [selectedClassCode, setSelectedClassCode] = useState<string>(defaultClsCode);
  const [boardingCode, setBoardingCode] = useState<string>(train?.from ?? "");
  const [passengers, setPassengers] = useState<PassengerInput[]>(() => [makePassenger()]);
  const [savedPresets, setSavedPresets] = useState<SavedPreset[]>([]);
  const [mobile, setMobile] = useState<string>(user?.mobile ?? "");
  const [email, setEmail] = useState<string>(user?.email ?? "");
  const [insuranceOpted, setInsuranceOpted] = useState<boolean>(true);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("UPI_QR");
  const [paymentRef, setPaymentRef] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [demoTicket, setDemoTicket] = useState<DemoTicketData | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || !user) return;
    let cancelled = false;
    fetch("/api/passengers", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { passengers?: SavedPreset[] } | null) => {
        if (!cancelled && json?.passengers) setSavedPresets(json.passengers);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [open, user]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

  const cls: ClassFareDetail | undefined = useMemo(() => {
    if (!train) return undefined;
    return (
      train.classes.find((c) => c.code === selectedClassCode) ??
      train.classes.find((c) => c.code === "SL") ??
      train.classes[0]
    );
  }, [train, selectedClassCode]);

  const boardingStops = useMemo(() => {
    if (!train) return [];
    const fromIdx = train.schedule.findIndex((s) => s.isFrom);
    const toIdx = train.schedule.findIndex((s) => s.isTo);
    if (fromIdx === -1 || toIdx === -1) return [];
    return train.schedule.slice(fromIdx, toIdx);
  }, [train]);

  const boardingName = useMemo(() => {
    if (!train) return "";
    return train.schedule.find((s) => s.code === boardingCode)?.name ?? train.fromName;
  }, [train, boardingCode]);

  const maxPassengers = train?.quota === "TQ" || train?.quota === "PT" ? 4 : 6;

  const fare = useMemo(() => {
    if (!cls) return null;
    if (!splitOption) {
      return computeBookingFare({ passengers, cls, insuranceOpted, paymentMode });
    }
    const [leg1, leg2] = splitOption.legs;
    const splitBase = Math.max(0, Math.round(splitOption.totalFare - cls.reservationCharge * 2));
    const combinedCls: ClassFareDetail = {
      ...cls,
      baseFare: splitBase,
      reservationCharge: cls.reservationCharge * 2,
      superfastCharge: cls.superfastCharge * 2,
      totalFare: Math.round(leg1.fare + leg2.fare),
    };
    const summary = computeBookingFare({
      passengers,
      cls: combinedCls,
      insuranceOpted,
      paymentMode,
    });
    const convTotal = Math.round(summary.convenienceTotal * 2 * 100) / 100;
    const convExtra = Math.round((convTotal - summary.convenienceTotal) * 100) / 100;
    return {
      ...summary,
      convenienceBase: summary.convenienceBase * 2,
      convenienceGst: Math.round(summary.convenienceGst * 2 * 100) / 100,
      convenienceTotal: convTotal,
      grandTotal: Math.round((summary.grandTotal + convExtra) * 100) / 100,
    };
  }, [passengers, cls, insuranceOpted, paymentMode, splitOption]);

  const berthOptions = useMemo(() => (cls ? berthOptionsForClass(cls.code) : []), [cls]);

  const updatePassenger = (id: string, patch: Partial<PassengerInput>) => {
    setPassengers((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    setError(null);
    setErrorField(null);
  };

  const addPassenger = (seed?: Partial<PassengerInput>) => {
    if (passengers.length >= maxPassengers) {
      toast.error(`Maximum ${maxPassengers} passengers allowed.`);
      return;
    }
    setPassengers((prev) => {
      if (seed && prev.length === 1 && !prev[0].name.trim() && prev[0].age === "") {
        return [makePassenger(seed)];
      }
      return [...prev, makePassenger(seed)];
    });
    setError(null);
  };

  const removePassenger = (id: string) => {
    if (passengers.length <= 1) {
      setPassengers([makePassenger()]);
      return;
    }
    setPassengers((prev) => prev.filter((p) => p.id !== id));
  };

  const validatePassengers = (): { message: string; fieldId: string } | null => {
    if (passengers.length === 0) return { message: "Add at least 1 passenger.", fieldId: "pax-section" };
    for (let i = 0; i < passengers.length; i++) {
      const p = passengers[i];
      if (p.name.trim().length < 2) {
        return { message: `Enter full name for Passenger ${i + 1}.`, fieldId: `pax-name-${p.id}` };
      }
      if (p.age === "" || p.age < 1 || p.age > 120) {
        return {
          message: `Enter valid age (1–120) for ${p.name || `Passenger ${i + 1}`}.`,
          fieldId: `pax-age-${p.id}`,
        };
      }
    }
    const payingCount = passengers.filter((p) => typeof p.age === "number" && p.age >= 5).length;
    if (payingCount === 0) {
      return {
        message: "At least one passenger aged 5+ is required.",
        fieldId: `pax-age-${passengers[0].id}`,
      };
    }
    if (!/^\d{10}$/.test(mobile.trim())) {
      return { message: "Enter a valid 10-digit mobile number.", fieldId: "pax-mobile" };
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return { message: "Enter a valid email address or leave it blank.", fieldId: "pax-email" };
    }
    return null;
  };

  const handleGoToReview = () => {
    const err = validatePassengers();
    if (err) {
      setError(err.message);
      setErrorField(err.fieldId);
      toast.error(err.message);
      const el = document.getElementById(err.fieldId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        if ("focus" in el) (el as HTMLElement).focus({ preventScroll: true });
      }
      return;
    }
    setError(null);
    setErrorField(null);
    setStep("review");
  };

  const handleConfirmDemoPay = async () => {
    if (!train || !cls || !fare) return;
    setSubmitting(true);
    const demoRef = `DEMO-${Math.floor(10000000 + Math.random() * 89999999)}`;
    const nowStr = new Date().toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    const refUsed = paymentRef.trim() || `UPI-DEMO-${demoRef.slice(-5)}`;
    const insuranceRef = insuranceOpted ? `DEMO-INS-${demoRef.slice(-6)}` : undefined;

    let savedToDb = false;
    if (user) {
      try {
        const splitSummary = splitOption
          ? `Ref ${demoRef} · ${splitOption.legs[0].from}→${splitOption.legs[0].to} + ${splitOption.legs[1].from}→${splitOption.legs[1].to} via ${splitOption.junction.name}`
          : `Sample Ref: ${demoRef} · Payment: ${paymentMode} (${refUsed})`;

        const res = await fetch("/api/trips", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            trainNo: train.trainNo,
            trainName: train.trainName,
            fromCode: train.from,
            fromName: train.fromName,
            boardingCode: boardingCode || train.from,
            boardingName,
            toCode: train.to,
            toName: train.toName,
            journeyDate,
            departTime: train.departTime12,
            arriveTime: train.arriveTime12,
            travelClass: cls.code,
            quota: train.quota,
            isSplit: Boolean(splitOption),
            splitSummary,
            passengers: fare.lines.map((l) => ({
              name: l.passenger.name.trim(),
              age: typeof l.passenger.age === "number" ? l.passenger.age : 18,
              gender: l.passenger.gender,
              berthPreference: l.passenger.berthPreference,
              fareType: l.fareType,
            })),
            contactMobile: mobile.trim(),
            contactEmail: email.trim(),
            insuranceOpted,
            estimatedTotal: fare.grandTotal,
            gstTotal: fare.gstTotal,
            status: "DEMO_BOOKED",
          }),
        });
        if (res.ok) savedToDb = true;
      } catch {
        /* still show demo ticket receipt */
      }
    }

    setDemoTicket({
      demoRef,
      bookedAt: nowStr,
      savedToDb,
      paymentMode,
      paymentRef: refUsed,
      insuranceRef,
    });
    setSubmitting(false);
    setStep("ticket");
    toast.success(
      savedToDb
        ? "Demo sample ticket generated & added to your Profile!"
        : "Demo sample ticket generated! Log in to save in Profile."
    );
  };

  const handleSimulateFailedPay = async () => {
    if (!train || !cls || !fare) return;
    setSubmitting(true);
    const failRef = `DEMO-FAIL-${Math.floor(100000 + Math.random() * 899999)}`;
    let logged = false;
    if (user) {
      try {
        const res = await fetch("/api/transactions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "FAILED_PAYMENT",
            refNo: failRef,
            title: `${train.trainNo} · ${train.trainName} (${cls.code})`,
            subtitle: `${boardingCode || train.from} → ${train.to} · ${journeyDate} · Payment timed out / declined (${paymentMode})`,
            amount: fare.grandTotal,
            status: "FAILED_DEMO",
            meta: { paymentMode, quota: train.quota },
          }),
        });
        logged = res.ok;
      } catch {
        logged = false;
      }
    }
    setSubmitting(false);
    toast.error(
      logged
        ? `Failed payment logged (${failRef}). View in Profile → Failed Transactions.`
        : `Payment failed (${failRef}, demo). Log in to save in Profile → Failed Transactions.`
    );
  };

  const copyText = async (val: string, key: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      toast.success(msg);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      toast.error("Could not copy.");
    }
  };

  const STEPS: { id: PlannerStep; label: string }[] = [
    { id: "passengers", label: "Passengers" },
    { id: "review", label: "Review GST" },
    { id: "payment", label: "QR Pay" },
    { id: "ticket", label: "Demo Ticket" },
  ];
  const stepIndex = STEPS.findIndex((s) => s.id === step);

  return (
    <AnimatePresence>
      {open && train && cls && fare && (
        <>
          <motion.div
            key="booking-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="no-print fixed inset-0 z-[60] bg-ink/55 backdrop-blur-[3px]"
            aria-hidden="true"
          />
          <motion.div
            key="booking-panel"
            role="dialog"
            aria-modal="true"
            aria-label={`Demo booking for ${train.trainNo} ${train.trainName}`}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 300, damping: 32 }}
            className="fixed inset-y-0 right-0 z-[60] flex w-full max-w-2xl flex-col overflow-hidden border-l border-border bg-background shadow-lift"
          >
            {/* Header */}
            <div className="no-print shrink-0 bg-gradient-to-r from-[#114b9e] via-[#1b5cb8] to-[#0f766e] px-4 pb-4 pt-4 text-white sm:px-6">
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex min-w-0 items-start gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (step === "review") setStep("passengers");
                      else if (step === "payment") setStep("review");
                      else onClose();
                    }}
                    aria-label={step === "passengers" || step === "ticket" ? "Close" : "Back"}
                    className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-white/15 hover:bg-white/25"
                  >
                    <ArrowLeft className="size-4" aria-hidden="true" />
                  </button>
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-white/80">
                      {step === "passengers" && "1. Passenger Details"}
                      {step === "review" && "2. Review Fare & GST"}
                      {step === "payment" && "3. Payment Mode & PhonePe QR"}
                      {step === "ticket" && "4. Demo Sample Ticket"}
                    </p>
                    <h2 className="truncate font-display text-[16px] font-bold leading-tight sm:text-lg">
                      {train.trainName} ({train.trainNo})
                    </h2>
                    <p className="truncate text-[11.5px] text-white/85">
                      {boardingCode || train.from} → {train.to} · {fmtDate(journeyDate)} ·{" "}
                      {cls.shortName} ({cls.code}) · {train.quota}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="grid size-8 shrink-0 place-items-center rounded-full bg-white/15 hover:bg-white/25"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-3.5 grid grid-cols-4 gap-1.5">
                {STEPS.map((s, i) => (
                  <div key={s.id} className="text-center">
                    <div
                      className={cn(
                        "h-1.5 rounded-full transition-colors",
                        i <= stepIndex ? "bg-amber-300" : "bg-white/25"
                      )}
                    />
                    <span
                      className={cn(
                        "mt-1 block text-[10px] font-semibold sm:text-[10.5px]",
                        i === stepIndex ? "text-white" : "text-white/75"
                      )}
                    >
                      {i + 1}. {s.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Clear Demo Label */}
            <div className="no-print shrink-0 border-b border-warning/35 bg-warning/10 px-4 py-2 text-[11px] font-semibold text-warning sm:px-6">
              DEMO / SAMPLE PROJECT FLOW — NOT valid for real rail travel. Official bookings happen on irctc.co.in.
            </div>

            {splitOption && (
              <div className="shrink-0 border-b border-success/30 bg-success/10 px-4 py-2 text-[11.5px] font-semibold text-success sm:px-6">
                Split Journey: {splitOption.legs[0].from}→{splitOption.legs[0].to} (₹{splitOption.legs[0].fare}) +{" "}
                {splitOption.legs[1].from}→{splitOption.legs[1].to} (₹{splitOption.legs[1].fare}) via{" "}
                {splitOption.junction.name}
              </div>
            )}

            {/* Body */}
            <div ref={scrollRef} className="scroll-thin min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
              {step === "passengers" && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-border bg-card p-3 shadow-sm sm:p-4">
                    <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2 sm:gap-3">
                      <div>
                        <p className="font-mono text-sm font-bold sm:text-base">{train.departTime12}</p>
                        <p className="text-[11px] font-semibold">{train.fromName}</p>
                      </div>
                      <div className="text-center text-[11px] text-muted-foreground">
                        {fmtDuration(train.durationMin)}
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-sm font-bold sm:text-base">{train.arriveTime12}</p>
                        <p className="text-[11px] font-semibold">{train.toName}</p>
                      </div>
                    </div>
                    <div className="mt-3 grid gap-2.5 border-t border-border/60 pt-3 sm:grid-cols-2">
                      <select
                        aria-label="Travel class"
                        value={cls.code}
                        onChange={(e) => setSelectedClassCode(e.target.value)}
                        className="h-9 rounded-lg border border-input bg-background px-2.5 text-[12px] font-semibold"
                      >
                        {train.classes.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.code} · {c.shortName} — {fmtRupees(c.totalFare)}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label="Boarding station"
                        value={boardingCode}
                        onChange={(e) => setBoardingCode(e.target.value)}
                        className="h-9 rounded-lg border border-input bg-background px-2.5 text-[12px] font-semibold"
                      >
                        {boardingStops.length > 0 ? (
                          boardingStops.map((st) => (
                            <option key={st.code} value={st.code}>
                              {st.name} ({st.code})
                            </option>
                          ))
                        ) : (
                          <option value={train.from}>
                            {train.fromName} ({train.from})
                          </option>
                        )}
                      </select>
                    </div>
                  </div>

                  <div id="pax-section" className="rounded-2xl border border-border bg-card p-3.5 shadow-sm sm:p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="flex items-center gap-2 text-[14px] font-semibold">
                        <Users className="size-4 text-primary" aria-hidden="true" />
                        Passengers ({passengers.length}/{maxPassengers})
                      </h3>
                      <button
                        type="button"
                        onClick={() => addPassenger()}
                        className="inline-flex items-center gap-1 rounded-full bg-[#114b9e] px-3 py-1 text-[11.5px] font-semibold text-white dark:bg-sky-600"
                      >
                        <UserPlus className="size-3.5" aria-hidden="true" />
                        Add New
                      </button>
                    </div>

                    {savedPresets.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {savedPresets.map((sp) => (
                          <button
                            key={sp.id}
                            type="button"
                            onClick={() =>
                              addPassenger({
                                name: sp.name,
                                age: sp.age,
                                gender: sp.gender,
                                berthPreference: sp.berthPreference,
                              })
                            }
                            className="rounded-full border border-border bg-secondary/40 px-2.5 py-0.5 text-[11px] font-medium hover:border-primary/50"
                          >
                            + {sp.name} ({sp.age}/{sp.gender[0]})
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="mt-3 space-y-3">
                      {passengers.map((p, idx) => (
                        <div key={p.id} className="rounded-xl border border-border/80 bg-secondary/20 p-3">
                          <div className="mb-2 flex items-center justify-between">
                            <span className="text-[12px] font-bold">Passenger {idx + 1}</span>
                            <button
                              type="button"
                              onClick={() => removePassenger(p.id)}
                              className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-danger/10 hover:text-danger"
                              aria-label={`Remove passenger ${idx + 1}`}
                            >
                              <Trash2 className="size-3.5" aria-hidden="true" />
                            </button>
                          </div>
                          <div className="grid gap-2 sm:grid-cols-[1fr_84px]">
                            <input
                              id={`pax-name-${p.id}`}
                              type="text"
                              value={p.name}
                              placeholder="Full Name"
                              onChange={(e) => updatePassenger(p.id, { name: e.target.value })}
                              className={cn(
                                "h-9 rounded-lg border bg-card px-3 text-[13px] font-medium",
                                errorField === `pax-name-${p.id}` ? "border-danger ring-2 ring-danger/25" : "border-input"
                              )}
                            />
                            <input
                              id={`pax-age-${p.id}`}
                              type="number"
                              inputMode="numeric"
                              min={1}
                              max={120}
                              value={p.age}
                              placeholder="Age"
                              onChange={(e) => {
                                const val = e.target.value;
                                updatePassenger(p.id, {
                                  age: val === "" ? "" : Math.min(120, Math.max(1, Number(val))),
                                });
                              }}
                              className={cn(
                                "h-9 rounded-lg border bg-card px-2.5 font-mono text-[13px] font-medium",
                                errorField === `pax-age-${p.id}` ? "border-danger ring-2 ring-danger/25" : "border-input"
                              )}
                            />
                          </div>
                          <div className="mt-2 grid gap-2 sm:grid-cols-2">
                            <div className="grid grid-cols-3 gap-1">
                              {(["Male", "Female", "Transgender"] as Gender[]).map((g) => (
                                <button
                                  key={g}
                                  type="button"
                                  onClick={() => updatePassenger(p.id, { gender: g })}
                                  className={cn(
                                    "h-9 rounded-lg border text-[11px] font-semibold",
                                    p.gender === g
                                      ? "border-[#114b9e] bg-[#e8f1ff] text-[#0f3f88] dark:border-sky-400 dark:bg-sky-500/20 dark:text-sky-200"
                                      : "border-input bg-card text-muted-foreground"
                                  )}
                                >
                                  {g === "Transgender" ? "Other" : g}
                                </button>
                              ))}
                            </div>
                            <select
                              value={p.berthPreference}
                              onChange={(e) =>
                                updatePassenger(p.id, {
                                  berthPreference: e.target.value as BerthPreference,
                                })
                              }
                              className="h-9 rounded-lg border border-input bg-card px-2.5 text-[12px] font-medium"
                            >
                              {berthOptions.map((b) => (
                                <option key={b.code} value={b.code}>
                                  {b.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border bg-card p-3.5 shadow-sm sm:p-4">
                    <h3 className="flex items-center gap-2 text-[14px] font-semibold">
                      <Smartphone className="size-4 text-primary" aria-hidden="true" />
                      Contact Details
                    </h3>
                    <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                      <input
                        id="pax-mobile"
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={mobile}
                        placeholder="10-digit mobile number *"
                        onChange={(e) => {
                          setMobile(e.target.value.replace(/\D/g, "").slice(0, 10));
                          setError(null);
                          setErrorField(null);
                        }}
                        className={cn(
                          "h-10 rounded-lg border bg-background px-3 font-mono text-[13px]",
                          errorField === "pax-mobile" ? "border-danger ring-2 ring-danger/25" : "border-input"
                        )}
                      />
                      <input
                        id="pax-email"
                        type="email"
                        value={email}
                        placeholder="Email (optional)"
                        onChange={(e) => {
                          setEmail(e.target.value);
                          setError(null);
                          setErrorField(null);
                        }}
                        className={cn(
                          "h-10 rounded-lg border bg-background px-3 text-[13px]",
                          errorField === "pax-email" ? "border-danger ring-2 ring-danger/25" : "border-input"
                        )}
                      />
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border bg-card p-3.5 shadow-sm sm:p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="flex items-center gap-2 text-[13.5px] font-semibold">
                        <ShieldCheck className="size-4 text-success" aria-hidden="true" />
                        Demo Travel Insurance
                      </h3>
                      <span className="rounded-full bg-warning/10 px-2 py-0.5 font-mono text-[10.5px] font-bold text-warning">
                        ₹{DEMO_INSURANCE_PER_PAX.toFixed(2)}/pax (Fake)
                      </span>
                    </div>
                    <div className="mt-2.5 flex gap-2">
                      <button
                        type="button"
                        onClick={() => setInsuranceOpted(true)}
                        className={cn(
                          "rounded-xl border px-3 py-1.5 text-[12px] font-semibold",
                          insuranceOpted
                            ? "border-success bg-success/10 text-success"
                            : "border-border text-muted-foreground"
                        )}
                      >
                        Yes (+{fmtRupeesExact(DEMO_INSURANCE_PER_PAX * fare.payingPassengers)})
                      </button>
                      <button
                        type="button"
                        onClick={() => setInsuranceOpted(false)}
                        className={cn(
                          "rounded-xl border px-3 py-1.5 text-[12px] font-semibold",
                          !insuranceOpted
                            ? "border-foreground bg-secondary text-foreground"
                            : "border-border text-muted-foreground"
                        )}
                      >
                        No
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {step === "review" && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                    <h3 className="text-[14px] font-semibold">Passengers ({fare.totalPassengers})</h3>
                    <div className="mt-2 divide-y divide-border/60">
                      {fare.lines.map((line, i) => (
                        <div key={line.passenger.id} className="flex justify-between py-2 text-[12.5px]">
                          <span>
                            {i + 1}. <strong>{line.passenger.name}</strong> ({line.passenger.age}/{line.passenger.gender[0]}) ·{" "}
                            {line.passenger.berthPreference}
                          </span>
                          <span className="font-mono font-bold">{fmtRupeesExact(line.total)}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                    <h3 className="text-[14px] font-semibold">Total Fare Breakdown (incl. GST &amp; Insurance)</h3>
                    <dl className="mt-3 space-y-2 font-mono text-[13px]">
                      <div className="flex justify-between">
                        <dt className="font-sans text-muted-foreground">Base Fare + Res + Charges</dt>
                        <dd>{fmtRupeesExact(fare.ticketSubtotalBeforeGst)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="font-sans text-muted-foreground">GST ({fare.gstRatePct}%)</dt>
                        <dd>{fmtRupeesExact(fare.gstTotal)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="font-sans text-muted-foreground">Demo Insurance</dt>
                        <dd>{fmtRupeesExact(fare.insuranceTotal)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="font-sans text-muted-foreground">Convenience Fee + 18% GST</dt>
                        <dd>{fmtRupeesExact(fare.convenienceTotal)}</dd>
                      </div>
                      <div className="flex justify-between rounded-xl bg-[#114b9e]/10 px-3 py-2.5 text-[15px] font-bold text-[#0f3f88] dark:bg-sky-500/20 dark:text-sky-200">
                        <dt className="font-sans">Total Payable Amount</dt>
                        <dd>{fmtRupeesExact(fare.grandTotal)}</dd>
                      </div>
                    </dl>
                  </div>
                </div>
              )}

              {step === "payment" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#5f259f]/35 bg-[#5f259f]/8 px-4 py-3">
                    <div>
                      <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#5f259f] dark:text-purple-300">
                        Total Amount to Pay (incl. GST + Insurance + Fee)
                      </p>
                      <p className="font-mono text-2xl font-extrabold text-foreground">
                        {fmtRupeesExact(fare.grandTotal)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(fare.grandTotal.toFixed(2), "amt", "Amount copied!")}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-[12px] font-semibold"
                    >
                      {copiedKey === "amt" ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
                      Copy Amount
                    </button>
                  </div>

                  {/* Payment modes */}
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: "UPI_QR", label: "PhonePe QR", icon: QrCode },
                        { id: "WALLET", label: "eWallet (Demo)", icon: Wallet },
                        { id: "CARD", label: "Card (Demo)", icon: CreditCard },
                      ] as const
                    ).map((m) => {
                      const Icon = m.icon;
                      const active = paymentMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setPaymentMode(m.id)}
                          className={cn(
                            "flex flex-col items-center gap-1 rounded-xl border p-2.5 text-[11.5px] font-semibold",
                            active
                              ? "border-[#5f259f] bg-[#5f259f]/10 text-[#5f259f] dark:border-purple-400 dark:text-purple-200"
                              : "border-border bg-card text-muted-foreground"
                          )}
                        >
                          <Icon className="size-4.5" aria-hidden="true" />
                          {m.label}
                        </button>
                      );
                    })}
                  </div>

                  {paymentMode === "UPI_QR" ? (
                    <div className="rounded-2xl border border-[#5f259f]/30 bg-card p-4 text-center shadow-sm">
                      <p className="text-[12.5px] font-bold text-[#5f259f] dark:text-purple-300">
                        Scan PhonePe QR &amp; Enter Exact Amount: {fmtRupeesExact(fare.grandTotal)}
                      </p>
                      <div className="mx-auto mt-3 max-w-[260px] overflow-hidden rounded-2xl border border-border bg-white p-2 shadow-sm">
                        <img
                          src="/payment-qr.jpg?v=2"
                          alt="PhonePe QR code - Vijay Patel"
                          className="h-auto w-full rounded-xl object-contain"
                        />
                      </div>
                      <input
                        type="text"
                        value={paymentRef}
                        placeholder="Optional: UTR / Transaction Ref (for demo receipt)"
                        onChange={(e) => setPaymentRef(e.target.value)}
                        className="mt-3 h-9 w-full rounded-lg border border-input bg-background px-3 font-mono text-[12px]"
                      />
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-border bg-card p-4 text-[12.5px] text-muted-foreground">
                      Simulated {paymentMode} demo payment — no real card number or password collected.
                    </div>
                  )}

                  <div className="text-center">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleSimulateFailedPay}
                      className="text-[12px] font-semibold text-danger underline-offset-2 hover:underline disabled:opacity-60"
                    >
                      Simulate Failed Payment (adds to Failed Transactions)
                    </button>
                  </div>
                </div>
              )}

              {step === "ticket" && demoTicket && (
                <div className="space-y-4">
                  <div className="print-only-card rounded-2xl border-2 border-dashed border-warning/60 bg-warning/10 p-4 text-center">
                    <CheckCircle2 className="mx-auto size-10 text-success" aria-hidden="true" />
                    <h3 className="mt-1.5 font-display text-lg font-bold text-foreground">
                      Demo Sample Ticket Generated
                    </h3>
                    <p className="mt-0.5 text-[11px] font-bold uppercase tracking-wider text-warning">
                      NOT VALID FOR REAL RAIL TRAVEL · SAMPLE PROJECT RECEIPT
                    </p>
                    <p className="mt-2 font-mono text-xl font-extrabold tracking-wider">
                      {demoTicket.demoRef}
                    </p>
                    <p className="text-[11.5px] text-muted-foreground">
                      {demoTicket.bookedAt} ·{" "}
                      {demoTicket.savedToDb ? (
                        "Saved to your Profile / Dashboard ✓"
                      ) : (
                        <button
                          type="button"
                          onClick={() => openAuthModal("login")}
                          className="font-semibold text-primary underline underline-offset-2 hover:brightness-110"
                        >
                          Sign in to save in Profile
                        </button>
                      )}
                    </p>
                  </div>

                  <div className="print-only-card rounded-2xl border border-border bg-card p-4 text-[12.5px] shadow-sm">
                    <p className="font-display text-base font-bold">
                      {train.trainNo} · {train.trainName} ({cls.code} · {train.quota})
                    </p>
                    <p className="text-muted-foreground">
                      {boardingName} ({boardingCode || train.from}) {train.departTime12} →{" "}
                      {train.toName} ({train.to}) {train.arriveTime12} · {fmtDate(journeyDate)}
                    </p>
                    <ul className="mt-3 space-y-1.5 border-t border-border/60 pt-2.5">
                      {fare.lines.map((l, i) => (
                        <li key={l.passenger.id} className="flex justify-between">
                          <span>
                            {i + 1}. {l.passenger.name} ({l.passenger.age}/{l.passenger.gender[0]})
                          </span>
                          <span className="font-mono font-semibold">{l.passenger.berthPreference} · SAMPLE</span>
                        </li>
                      ))}
                    </ul>
                    <dl className="mt-3 space-y-1 border-t border-border/60 pt-2.5 font-mono text-[12px]">
                      <div className="flex justify-between">
                        <dt className="font-sans text-muted-foreground">GST ({fare.gstRatePct}%)</dt>
                        <dd>{fmtRupeesExact(fare.gstTotal)}</dd>
                      </div>
                      {demoTicket.insuranceRef && (
                        <div className="flex justify-between">
                          <dt className="font-sans text-muted-foreground">Demo Insurance ({demoTicket.insuranceRef})</dt>
                          <dd>{fmtRupeesExact(fare.insuranceTotal)}</dd>
                        </div>
                      )}
                      <div className="flex justify-between pt-1 text-[14px] font-bold text-success">
                        <dt className="font-sans">Total (Demo Paid)</dt>
                        <dd>{fmtRupeesExact(fare.grandTotal)}</dd>
                      </div>
                      <p className="pt-1 font-sans text-[11px] text-muted-foreground">
                        Payment Ref: <strong className="font-mono">{demoTicket.paymentRef}</strong> ({demoTicket.paymentMode})
                      </p>
                    </dl>
                  </div>

                  <div className="no-print grid grid-cols-2 gap-2.5">
                    <Link
                      href="/profile"
                      onClick={onClose}
                      className="flex h-10 items-center justify-center rounded-xl bg-[#114b9e] text-[12.5px] font-bold text-white dark:bg-sky-600"
                    >
                      View in Profile
                    </Link>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border bg-card text-[12.5px] font-semibold"
                    >
                      <Printer className="size-4" aria-hidden="true" />
                      Print / PDF
                    </button>
                  </div>

                  <a
                    href="https://www.irctc.co.in/nget/train-search"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="no-print flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-border bg-secondary/40 text-[12px] font-semibold text-foreground hover:bg-secondary"
                  >
                    For Real Travel: Book on Official IRCTC
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                  </a>
                </div>
              )}
            </div>

            {/* Sticky Bottom Bar */}
            <div className="no-print shrink-0 border-t border-border bg-card px-4 py-3 sm:px-6 sm:py-3.5">
              {step === "passengers" && error && (
                <p role="alert" className="mb-2 rounded-lg border border-danger/35 bg-danger/10 px-3 py-1.5 text-[12px] font-semibold text-danger">
                  {error}
                </p>
              )}
              {step === "passengers" && (
                <div className="flex items-center justify-between gap-2.5">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Total ({fare.payingPassengers} pax · GST + Ins.)
                    </p>
                    <p className="font-mono text-base font-extrabold sm:text-lg">
                      {fmtRupeesExact(fare.grandTotal)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleGoToReview}
                    className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#114b9e] px-4 text-[12.5px] font-bold text-white dark:bg-sky-600 sm:px-5"
                  >
                    Review Fare
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              {step === "review" && (
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setStep("passengers")}
                    className="h-11 rounded-xl border border-border bg-card px-4 text-[13px] font-semibold"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep("payment")}
                    className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#5f259f] text-[13px] font-bold text-white hover:brightness-110"
                  >
                    Proceed to QR Payment ({fmtRupeesExact(fare.grandTotal)})
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              {step === "payment" && (
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setStep("review")}
                    className="h-11 rounded-xl border border-border bg-card px-4 text-[13px] font-semibold"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleConfirmDemoPay}
                    className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-success text-[13px] font-bold text-white hover:brightness-110 disabled:opacity-60"
                  >
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                    {submitting ? "Generating…" : `I Paid (Demo) — Generate Ticket`}
                  </button>
                </div>
              )}

              {step === "ticket" && (
                <button
                  type="button"
                  onClick={onClose}
                  className="h-10 w-full rounded-xl bg-[#114b9e] text-[13px] font-bold text-white dark:bg-sky-600"
                >
                  Done
                </button>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
