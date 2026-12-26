"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  Check,
  Copy,
  ExternalLink,
  Printer,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserPlus,
  Users,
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
} from "@/lib/booking";
import { useAuth } from "@/features/auth/use-auth";
import type { ClassFareDetail, TrainSearchEntry } from "@/lib/train-catalog";
import type { SplitOption } from "@/lib/types";

type PlannerStep = "passengers" | "review" | "handoff";

interface SavedPreset {
  id: string;
  name: string;
  age: number;
  gender: Gender;
  berthPreference: BerthPreference;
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
  const [autoUpgrade, setAutoUpgrade] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [savingTrip, setSavingTrip] = useState(false);
  const [savedTripId, setSavedTripId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Fetch authenticated user's Master Passengers from DB
  useEffect(() => {
    if (!open || !user) return;
    let cancelled = false;
    fetch("/api/passengers", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { passengers?: SavedPreset[] } | null) => {
        if (!cancelled && json?.passengers) {
          setSavedPresets(json.passengers);
        }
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
      return computeBookingFare({
        passengers,
        cls,
        insuranceOpted,
        paymentMode: "UPI_QR",
      });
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
      paymentMode: "UPI_QR",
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
  }, [passengers, cls, insuranceOpted, splitOption]);

  const berthOptions = useMemo(() => (cls ? berthOptionsForClass(cls.code) : []), [cls]);

  const updatePassenger = (id: string, patch: Partial<PassengerInput>) => {
    setPassengers((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    setError(null);
    setErrorField(null);
  };

  const addPassenger = (seed?: Partial<PassengerInput>) => {
    if (passengers.length >= maxPassengers) {
      toast.error(`Maximum ${maxPassengers} passengers allowed per PNR in ${train?.quota ?? "GN"} quota.`);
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
    if (passengers.length === 0) {
      return { message: "Add at least 1 passenger.", fieldId: "pax-section" };
    }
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
        message: "At least one passenger aged 5+ is required with an infant.",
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

  const buildSummaryText = (): string => {
    if (!train || !cls || !fare) return "";
    const lines = [
      "Book_Ticket_App — Trip Plan (Book on Official IRCTC)",
      `Train: ${train.trainNo} ${train.trainName} · ${cls.name} (${cls.code}) · ${train.quota}`,
      `Route: ${boardingName} (${boardingCode || train.from}) → ${train.toName} (${train.to})`,
      `Date: ${fmtDate(journeyDate)} · ${train.departTime12} → ${train.arriveTime12}`,
    ];
    if (splitOption) {
      lines.push(
        `Split Journey (2 tickets, same train):`,
        `  Leg 1: ${splitOption.legs[0].from} → ${splitOption.legs[0].to} (₹${splitOption.legs[0].fare})`,
        `  Leg 2: ${splitOption.legs[1].from} → ${splitOption.legs[1].to} (₹${splitOption.legs[1].fare}) via ${splitOption.junction.name} (${splitOption.junction.haltMin}m halt)`
      );
    }
    lines.push("", "Passengers:");
    fare.lines.forEach((line, i) => {
      lines.push(
        `  ${i + 1}. ${line.passenger.name} (${line.passenger.age}/${line.passenger.gender[0]}) · Pref: ${line.passenger.berthPreference} · ${line.fareType}`
      );
    });
    lines.push(
      "",
      `Estimated Fare + GST (${fare.gstRatePct}%): ${fmtRupeesExact(fare.ticketTotalWithGst)}`,
      `IRCTC Travel Insurance Estimate: ${fmtRupeesExact(fare.insuranceTotal)}`,
      `IRCTC Convenience Fee Estimate: ${fmtRupeesExact(fare.convenienceTotal)}`,
      `Estimated Total on IRCTC: ${fmtRupeesExact(fare.grandTotal)}`,
      `Mobile: ${mobile}${email ? ` · Email: ${email}` : ""}`,
      "",
      "Note: Complete official booking & payment at https://www.irctc.co.in/nget/train-search"
    );
    return lines.join("\n");
  };

  const handleSaveTrip = async (status: "PLANNED" | "REDIRECTED_TO_IRCTC" = "PLANNED") => {
    if (!train || !cls || !fare || !user) return;
    setSavingTrip(true);
    try {
      const splitSummary = splitOption
        ? `${splitOption.legs[0].from}→${splitOption.legs[0].to} + ${splitOption.legs[1].from}→${splitOption.legs[1].to} via ${splitOption.junction.name} (${splitOption.junction.haltMin}m halt)`
        : null;

      if (savedTripId && status === "REDIRECTED_TO_IRCTC") {
        await fetch("/api/trips", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: savedTripId, status }),
        });
        toast.success("Trip marked as redirected to IRCTC.");
        return;
      }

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
          status,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json?.error ?? "Could not save trip plan.");
      } else {
        setSavedTripId(json.trip.id);
        toast.success("Trip plan saved to your Dashboard!");
      }
    } catch {
      toast.error("Network error while saving trip plan.");
    } finally {
      setSavingTrip(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildSummaryText());
      setCopiedKey("summary");
      toast.success("Journey & passenger details copied for IRCTC!");
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      toast.error("Could not copy to clipboard.");
    }
  };

  const STEPS: { id: PlannerStep; label: string }[] = [
    { id: "passengers", label: "Passengers" },
    { id: "review", label: "Review Fare" },
    { id: "handoff", label: "Book on IRCTC" },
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
            aria-label={`Plan journey for ${train.trainNo} ${train.trainName}`}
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
                      else if (step === "handoff") setStep("review");
                      else onClose();
                    }}
                    aria-label={step === "passengers" ? "Close planner" : "Go back"}
                    className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-white/15 hover:bg-white/25"
                  >
                    <ArrowLeft className="size-4" aria-hidden="true" />
                  </button>
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-white/80">
                      {step === "passengers" && "Step 6 · Passenger Details"}
                      {step === "review" && "Step 7 · Review Journey & Fare"}
                      {step === "handoff" && "Step 8 · Continue to IRCTC"}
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

              {/* Stepper */}
              <div className="mt-3.5 grid grid-cols-3 gap-2">
                {STEPS.map((s, i) => {
                  const canJump = i < stepIndex || (i === 1 && step === "passengers");
                  return (
                    <button
                      key={s.id}
                      type="button"
                      disabled={!canJump}
                      onClick={() => {
                        if (i < stepIndex) setStep(s.id);
                        else if (i === 1 && step === "passengers") handleGoToReview();
                      }}
                      className={cn(
                        "text-center",
                        canJump ? "cursor-pointer" : "cursor-default"
                      )}
                    >
                      <div
                        className={cn(
                          "h-1.5 rounded-full transition-colors",
                          i <= stepIndex ? "bg-amber-300" : "bg-white/25"
                        )}
                      />
                      <span
                        className={cn(
                          "mt-1 block text-[10.5px] font-semibold",
                          i === stepIndex ? "text-white" : "text-white/75"
                        )}
                      >
                        {i + 1}. {s.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Honest disclosure banner */}
            <div className="no-print shrink-0 border-b border-primary/20 bg-accent/50 px-4 py-2 text-[11px] font-medium text-accent-foreground sm:px-6">
              Official bookings, payments &amp; PNR generation happen exclusively on{" "}
              <strong>IRCTC (irctc.co.in)</strong>. No payments are collected here.
            </div>

            {splitOption && (
              <div className="shrink-0 border-b border-success/30 bg-success/10 px-4 py-2 text-[11.5px] font-semibold text-success sm:px-6">
                Split Journey (2 tickets, same train):{" "}
                <span className="font-mono">
                  {splitOption.legs[0].from}→{splitOption.legs[0].to} (₹{splitOption.legs[0].fare}) +{" "}
                  {splitOption.legs[1].from}→{splitOption.legs[1].to} (₹{splitOption.legs[1].fare})
                </span>{" "}
                via {splitOption.junction.name} ({splitOption.junction.haltMin}m halt)
              </div>
            )}

            {/* Scrollable Body */}
            <div ref={scrollRef} className="scroll-thin min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
              {/* ============ STEP 1: PASSENGERS ============ */}
              {step === "passengers" && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-border bg-card p-3 shadow-sm sm:p-4">
                    <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2 sm:gap-3">
                      <div>
                        <p className="font-mono text-sm font-bold sm:text-base">{train.departTime12}</p>
                        <p className="text-[11px] font-semibold">{train.fromName}</p>
                        <p className="font-mono text-[10.5px] text-muted-foreground">({train.from})</p>
                      </div>
                      <div className="flex flex-col items-center text-center">
                        <span className="text-[11px] font-medium text-muted-foreground">
                          {fmtDuration(train.durationMin)}
                        </span>
                        <span className="mt-1 rounded-full bg-secondary px-2 py-0.5 font-mono text-[10px] font-semibold text-secondary-foreground">
                          {cls.code} · {train.quota}
                        </span>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-sm font-bold sm:text-base">
                          {train.arriveTime12}
                          {train.arriveDayOffset > 0 && (
                            <sup className="ml-0.5 text-[10px] text-warning">+{train.arriveDayOffset}</sup>
                          )}
                        </p>
                        <p className="text-[11px] font-semibold">{train.toName}</p>
                        <p className="font-mono text-[10.5px] text-muted-foreground">({train.to})</p>
                      </div>
                    </div>

                    <div className="mt-3 grid gap-2.5 border-t border-border/60 pt-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="booking-class"
                          className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground"
                        >
                          Travel Class
                        </label>
                        <select
                          id="booking-class"
                          value={cls.code}
                          onChange={(e) => {
                            setSelectedClassCode(e.target.value);
                            setPassengers((prev) =>
                              prev.map((p) => ({ ...p, berthPreference: "NO_PREF" }))
                            );
                          }}
                          className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-[12px] font-semibold"
                        >
                          {train.classes.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.code} · {c.shortName} — {fmtRupees(c.totalFare)}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="boarding-station"
                          className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground"
                        >
                          Boarding Station
                        </label>
                        <select
                          id="boarding-station"
                          value={boardingCode}
                          onChange={(e) => setBoardingCode(e.target.value)}
                          className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-[12px] font-semibold"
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
                  </div>

                  {/* Passengers */}
                  <div id="pax-section" className="rounded-2xl border border-border bg-card p-3.5 shadow-sm sm:p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="flex items-center gap-2 text-[14px] font-semibold">
                        <Users className="size-4 text-primary" aria-hidden="true" />
                        Passengers ({passengers.length}/{maxPassengers})
                      </h3>
                      <button
                        type="button"
                        onClick={() => addPassenger()}
                        className="inline-flex items-center gap-1 rounded-full bg-[#114b9e] px-3 py-1 text-[11.5px] font-semibold text-white hover:brightness-110 dark:bg-sky-600"
                      >
                        <UserPlus className="size-3.5" aria-hidden="true" />
                        Add New
                      </button>
                    </div>

                    {savedPresets.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-medium text-muted-foreground">Saved:</span>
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
                            className="rounded-full border border-border bg-secondary/40 px-2.5 py-0.5 text-[11px] font-medium hover:border-primary/50 hover:bg-accent/50"
                          >
                            + {sp.name} ({sp.age}/{sp.gender[0]})
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="mt-3 space-y-3">
                      {passengers.map((p, idx) => {
                        const ageNum = typeof p.age === "number" ? p.age : null;
                        const isInfant = ageNum !== null && ageNum > 0 && ageNum < 5;
                        const isChild = ageNum !== null && ageNum >= 5 && ageNum <= 11;
                        const isSenior =
                          ageNum !== null &&
                          ((p.gender === "Male" && ageNum >= 60) ||
                            (p.gender === "Female" && ageNum >= 45));

                        return (
                          <div key={p.id} className="rounded-xl border border-border/80 bg-secondary/20 p-3">
                            <div className="mb-2 flex items-center justify-between gap-2">
                              <span className="text-[12px] font-bold">
                                Passenger {idx + 1}
                                {isInfant && (
                                  <span className="ml-2 rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-semibold text-success">
                                    Free (&lt;5)
                                  </span>
                                )}
                                {isChild && (
                                  <span className="ml-2 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
                                    Child (5–11)
                                  </span>
                                )}
                                {isSenior && (
                                  <span className="ml-2 rounded-full bg-warning/15 px-2 py-0.5 text-[10px] font-semibold text-warning">
                                    Sr. Citizen LB
                                  </span>
                                )}
                              </span>
                              <button
                                type="button"
                                onClick={() => removePassenger(p.id)}
                                aria-label={`Remove passenger ${idx + 1}`}
                                className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-danger/10 hover:text-danger"
                              >
                                <Trash2 className="size-3.5" aria-hidden="true" />
                              </button>
                            </div>

                            <div className="grid gap-2 sm:grid-cols-[1fr_84px]">
                              <div>
                                <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                                  Full Name (as per ID)
                                </label>
                                <input
                                  id={`pax-name-${p.id}`}
                                  type="text"
                                  value={p.name}
                                  placeholder="e.g. Rahul Verma"
                                  onChange={(e) => updatePassenger(p.id, { name: e.target.value })}
                                  className={cn(
                                    "h-9 w-full rounded-lg border bg-card px-3 text-[13px] font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                    errorField === `pax-name-${p.id}`
                                      ? "border-danger ring-2 ring-danger/25"
                                      : "border-input"
                                  )}
                                />
                              </div>
                              <div>
                                <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                                  Age
                                </label>
                                <input
                                  id={`pax-age-${p.id}`}
                                  type="number"
                                  inputMode="numeric"
                                  min={1}
                                  max={120}
                                  value={p.age}
                                  placeholder="25"
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    updatePassenger(p.id, {
                                      age: val === "" ? "" : Math.min(120, Math.max(1, Number(val))),
                                    });
                                  }}
                                  className={cn(
                                    "h-9 w-full rounded-lg border bg-card px-2.5 font-mono text-[13px] font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                    errorField === `pax-age-${p.id}`
                                      ? "border-danger ring-2 ring-danger/25"
                                      : "border-input"
                                  )}
                                />
                              </div>
                            </div>

                            <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                              <div>
                                <span className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                                  Gender
                                </span>
                                <div className="grid grid-cols-3 gap-1">
                                  {(["Male", "Female", "Transgender"] as Gender[]).map((g) => (
                                    <button
                                      key={g}
                                      type="button"
                                      onClick={() => updatePassenger(p.id, { gender: g })}
                                      className={cn(
                                        "h-9 rounded-lg border text-[11px] font-semibold transition-colors",
                                        p.gender === g
                                          ? "border-[#114b9e] bg-[#e8f1ff] text-[#0f3f88] dark:border-sky-400 dark:bg-sky-500/20 dark:text-sky-200"
                                          : "border-input bg-card text-muted-foreground hover:text-foreground"
                                      )}
                                    >
                                      {g === "Transgender" ? "Other" : g}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              <div>
                                <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                                  Berth Preference
                                </label>
                                <select
                                  value={p.berthPreference}
                                  disabled={isInfant}
                                  onChange={(e) =>
                                    updatePassenger(p.id, {
                                      berthPreference: e.target.value as BerthPreference,
                                    })
                                  }
                                  className="h-9 w-full rounded-lg border border-input bg-card px-2.5 text-[12px] font-medium disabled:opacity-60"
                                >
                                  {berthOptions.map((b) => (
                                    <option key={b.code} value={b.code}>
                                      {b.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            {isChild && (
                              <label className="mt-2 flex cursor-pointer items-center gap-2 text-[12px]">
                                <input
                                  type="checkbox"
                                  checked={p.childNeedsBerth}
                                  onChange={(e) =>
                                    updatePassenger(p.id, { childNeedsBerth: e.target.checked })
                                  }
                                  className="size-4 accent-[#114b9e]"
                                />
                                Full berth required (uncheck for Half Base Fare)
                              </label>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Contact */}
                  <div className="rounded-2xl border border-border bg-card p-3.5 shadow-sm sm:p-4">
                    <h3 className="flex items-center gap-2 text-[14px] font-semibold">
                      <Smartphone className="size-4 text-primary" aria-hidden="true" />
                      Contact Details
                    </h3>
                    <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="pax-mobile"
                          className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground"
                        >
                          Mobile Number *
                        </label>
                        <input
                          id="pax-mobile"
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          value={mobile}
                          placeholder="10-digit mobile"
                          onChange={(e) => {
                            setMobile(e.target.value.replace(/\D/g, "").slice(0, 10));
                            setError(null);
                            setErrorField(null);
                          }}
                          className={cn(
                            "h-10 w-full rounded-lg border bg-background px-3 font-mono text-[13px] font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            errorField === "pax-mobile"
                              ? "border-danger ring-2 ring-danger/25"
                              : "border-input"
                          )}
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="pax-email"
                          className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground"
                        >
                          Email (optional)
                        </label>
                        <input
                          id="pax-email"
                          type="email"
                          value={email}
                          placeholder="you@example.com"
                          onChange={(e) => {
                            setEmail(e.target.value);
                            setError(null);
                            setErrorField(null);
                          }}
                          className={cn(
                            "h-10 w-full rounded-lg border bg-background px-3 text-[13px] focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            errorField === "pax-email"
                              ? "border-danger ring-2 ring-danger/25"
                              : "border-input"
                          )}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Insurance estimate */}
                  <div className="rounded-2xl border border-border bg-card p-3.5 shadow-sm sm:p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="flex items-center gap-2 text-[13.5px] font-semibold">
                        <ShieldCheck className="size-4 text-success" aria-hidden="true" />
                        Include IRCTC Travel Insurance in Estimate
                      </h3>
                      <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 font-mono text-[10.5px] font-bold">
                        ₹{DEMO_INSURANCE_PER_PAX.toFixed(2)}/pax
                      </span>
                    </div>
                    <p className="mt-1 text-[11.5px] text-muted-foreground">
                      Optional add-on purchased directly during IRCTC checkout (no policy is issued by this app).
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setInsuranceOpted(true)}
                        className={cn(
                          "rounded-xl border px-3 py-1.5 text-[12px] font-semibold",
                          insuranceOpted
                            ? "border-success bg-success/10 text-success"
                            : "border-border bg-secondary/20 text-muted-foreground"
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
                            : "border-border bg-secondary/20 text-muted-foreground"
                        )}
                      >
                        No
                      </button>
                    </div>
                    <label className="mt-3 flex cursor-pointer items-center gap-2 border-t border-border/60 pt-2.5 text-[12px] text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={autoUpgrade}
                        onChange={(e) => setAutoUpgrade(e.target.checked)}
                        className="size-4 accent-[#114b9e]"
                      />
                      Note preference for Free Auto-Upgradation on IRCTC
                    </label>
                  </div>
                </div>
              )}

              {/* ============ STEP 2: REVIEW & FARE ============ */}
              {step === "review" && (
                <div className="space-y-4">
                  <div className="print-only-card rounded-2xl border border-border bg-card p-4 shadow-sm">
                    <h3 className="text-[14px] font-semibold">Journey Summary</h3>
                    <div className="mt-2 grid gap-1.5 text-[12.5px] sm:grid-cols-2">
                      <p>
                        <span className="text-muted-foreground">Train:</span>{" "}
                        <strong>
                          {train.trainNo} · {train.trainName}
                        </strong>
                      </p>
                      <p>
                        <span className="text-muted-foreground">Date:</span>{" "}
                        <strong>{fmtDate(journeyDate)}</strong>
                      </p>
                      <p>
                        <span className="text-muted-foreground">Route:</span>{" "}
                        <strong>
                          {boardingCode || train.from} → {train.to}
                        </strong>
                      </p>
                      <p>
                        <span className="text-muted-foreground">Class / Quota:</span>{" "}
                        <strong>
                          {cls.name} ({cls.code}) · {train.quota}
                        </strong>
                      </p>
                      <p>
                        <span className="text-muted-foreground">Mobile:</span>{" "}
                        <strong className="font-mono">{mobile}</strong>
                      </p>
                      <p>
                        <span className="text-muted-foreground">Auto-Upgrade:</span>{" "}
                        <strong>{autoUpgrade ? "Opted" : "No"}</strong>
                      </p>
                    </div>
                  </div>

                  <div className="print-only-card overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
                    <div className="bg-secondary/50 px-4 py-2.5 text-[12.5px] font-semibold">
                      Passengers ({fare.totalPassengers})
                    </div>
                    <div className="divide-y divide-border/60">
                      {fare.lines.map((line, i) => (
                        <div
                          key={line.passenger.id}
                          className="flex items-center justify-between gap-2 px-4 py-2.5 text-[12.5px]"
                        >
                          <div>
                            <p className="font-semibold">
                              {i + 1}. {line.passenger.name}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {line.passenger.age} yrs · {line.passenger.gender} · Pref:{" "}
                              <strong>{line.passenger.berthPreference}</strong>
                            </p>
                          </div>
                          <div className="text-right font-mono">
                            <p className="font-bold">{fmtRupeesExact(line.total)}</p>
                            <p className="text-[10.5px] text-muted-foreground">{line.fareType}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="print-only-card rounded-2xl border border-border bg-card p-4 shadow-sm">
                    <h3 className="text-[14px] font-semibold">
                      Estimated Fare Breakdown (for IRCTC Checkout)
                    </h3>
                    <dl className="mt-3 space-y-2 font-mono text-[13px]">
                      <div className="flex justify-between">
                        <dt className="font-sans text-muted-foreground">
                          Base Fare ({fare.payingPassengers} paying pax)
                        </dt>
                        <dd>{fmtRupeesExact(fare.baseFareTotal)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="font-sans text-muted-foreground">Reservation Charge</dt>
                        <dd>{fmtRupeesExact(fare.reservationTotal)}</dd>
                      </div>
                      {fare.superfastTotal > 0 && (
                        <div className="flex justify-between">
                          <dt className="font-sans text-muted-foreground">Superfast Surcharge</dt>
                          <dd>{fmtRupeesExact(fare.superfastTotal)}</dd>
                        </div>
                      )}
                      {fare.cateringTotal > 0 && (
                        <div className="flex justify-between">
                          <dt className="font-sans text-muted-foreground">Catering Charge</dt>
                          <dd>{fmtRupeesExact(fare.cateringTotal)}</dd>
                        </div>
                      )}
                      {fare.dynamicTotal > 0 && (
                        <div className="flex justify-between text-warning">
                          <dt className="font-sans">Dynamic Flexi-Fare</dt>
                          <dd>{fmtRupeesExact(fare.dynamicTotal)}</dd>
                        </div>
                      )}
                      {fare.tatkalTotal > 0 && (
                        <div className="flex justify-between text-warning">
                          <dt className="font-sans">Tatkal / PT Surcharge</dt>
                          <dd>{fmtRupeesExact(fare.tatkalTotal)}</dd>
                        </div>
                      )}
                      <div className="flex justify-between border-t border-border/60 pt-2">
                        <dt className="font-sans text-muted-foreground">
                          GST ({fare.gstRatePct}% {cls.isAC ? "on AC class" : "exempt Non-AC"})
                        </dt>
                        <dd className="font-semibold">{fmtRupeesExact(fare.gstTotal)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="font-sans text-muted-foreground">
                          IRCTC Insurance Estimate ({fare.insuranceOpted ? `${fare.payingPassengers} × ₹0.45` : "Not opted"})
                        </dt>
                        <dd>{fmtRupeesExact(fare.insuranceTotal)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="font-sans text-muted-foreground">
                          IRCTC Convenience Fee ({splitOption ? "2 tickets" : "1 ticket"} · UPI + 18% GST)
                        </dt>
                        <dd>{fmtRupeesExact(fare.convenienceTotal)}</dd>
                      </div>
                      <div className="flex justify-between rounded-xl bg-[#114b9e]/10 px-3 py-2.5 text-[15px] font-bold text-[#0f3f88] dark:bg-sky-500/20 dark:text-sky-200">
                        <dt className="font-sans">Estimated Total on IRCTC</dt>
                        <dd>{fmtRupeesExact(fare.grandTotal)}</dd>
                      </div>
                    </dl>
                  </div>
                </div>
              )}

              {/* ============ STEP 3: AUTHORIZED BOOKING HANDOFF ============ */}
              {step === "handoff" && (
                <div className="space-y-4">
                  <div className="print-only-card rounded-2xl border border-success/40 bg-success/8 p-5 text-center">
                    <ShieldCheck className="mx-auto size-10 text-success" aria-hidden="true" />
                    <h3 className="mt-2 font-display text-lg font-bold">
                      Ready to Book on Official IRCTC
                    </h3>
                    <p className="mx-auto mt-1 max-w-md text-[12.5px] leading-relaxed text-muted-foreground">
                      This application does not process payments or generate fake PNRs. Complete
                      your official reservation safely on{" "}
                      <strong className="text-foreground">irctc.co.in</strong>
                      {splitOption
                        ? " by booking each leg as a separate ticket on the same train."
                        : "."}
                    </p>
                    <p className="mt-3 font-mono text-xl font-extrabold text-foreground">
                      Est. Total: {fmtRupeesExact(fare.grandTotal)}
                    </p>
                  </div>

                  {/* Save to account DB */}
                  <div className="no-print rounded-2xl border border-border bg-card p-4 shadow-sm">
                    <h4 className="flex items-center gap-2 text-[14px] font-semibold">
                      <BookmarkCheck className="size-4 text-primary" aria-hidden="true" />
                      Save Trip Plan to Your Dashboard
                    </h4>
                    {user ? (
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[12px] text-muted-foreground">
                          {savedTripId
                            ? "Saved to your account history. You can view or print it anytime in Dashboard."
                            : `Save this itinerary under ${user.email} so you don't lose your passenger & fare details.`}
                        </p>
                        <button
                          type="button"
                          disabled={savingTrip || Boolean(savedTripId)}
                          onClick={() => handleSaveTrip("PLANNED")}
                          className={cn(
                            "rounded-xl px-4 py-2 text-[12.5px] font-bold transition-colors",
                            savedTripId
                              ? "bg-success/15 text-success"
                              : "bg-primary text-primary-foreground hover:brightness-110 disabled:opacity-60"
                          )}
                        >
                          {savedTripId
                            ? "Saved to Dashboard ✓"
                            : savingTrip
                              ? "Saving…"
                              : "Save Trip Plan"}
                        </button>
                      </div>
                    ) : (
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                        <p className="text-muted-foreground">
                          Log in to save this trip plan &amp; passenger list in your dashboard.
                        </p>
                        <Link
                          href="/login"
                          className="rounded-xl border border-border bg-secondary/40 px-3.5 py-1.5 font-semibold hover:bg-secondary"
                        >
                          Login / Sign Up
                        </Link>
                      </div>
                    )}
                  </div>

                  {/* Printable Itinerary Card */}
                  <div className="print-only-card rounded-2xl border border-border bg-card p-4 text-[12.5px] shadow-sm">
                    <p className="font-display text-sm font-bold">
                      {train.trainNo} · {train.trainName} ({cls.code} · {train.quota})
                    </p>
                    <p className="text-muted-foreground">
                      {boardingName} ({boardingCode || train.from}) {train.departTime12} →{" "}
                      {train.toName} ({train.to}) {train.arriveTime12} · {fmtDate(journeyDate)}
                    </p>
                    <ul className="mt-2.5 space-y-1 border-t border-border/60 pt-2">
                      {fare.lines.map((l, i) => (
                        <li key={l.passenger.id} className="flex justify-between">
                          <span>
                            {i + 1}. {l.passenger.name} ({l.passenger.age}/{l.passenger.gender[0]})
                          </span>
                          <span className="font-mono">{l.passenger.berthPreference}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 border-t border-border/60 pt-2 text-[10.5px] text-muted-foreground">
                      Itinerary planner summary only — NOT a valid railway travel ticket or PNR.
                    </p>
                  </div>

                  <div className="no-print grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border bg-card text-[12.5px] font-semibold hover:bg-secondary/60"
                    >
                      {copiedKey === "summary" ? (
                        <Check className="size-4 text-success" aria-hidden="true" />
                      ) : (
                        <Copy className="size-4" aria-hidden="true" />
                      )}
                      {copiedKey === "summary" ? "Copied" : "Copy Details"}
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border bg-card text-[12.5px] font-semibold hover:bg-secondary/60"
                    >
                      <Printer className="size-4" aria-hidden="true" />
                      Print / Save PDF
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Sticky Bottom Bar */}
            <div className="no-print shrink-0 border-t border-border bg-card px-4 py-3 sm:px-6 sm:py-3.5">
              {step === "passengers" && error && (
                <p
                  role="alert"
                  className="mb-2 rounded-lg border border-danger/35 bg-danger/10 px-3 py-1.5 text-[12px] font-semibold text-danger"
                >
                  {error}
                </p>
              )}
              {step === "passengers" && (
                <div className="flex items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Est. Total ({fare.payingPassengers} pax · GST)
                    </p>
                    <p className="font-mono text-base font-extrabold sm:text-lg">
                      {fmtRupeesExact(fare.grandTotal)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleGoToReview}
                    className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-[#114b9e] px-4 text-[12.5px] font-bold text-white hover:brightness-110 dark:bg-sky-600 sm:px-5 sm:text-[13.5px]"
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
                    className="h-11 rounded-xl border border-border bg-card px-4 text-[13px] font-semibold hover:bg-secondary/60"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep("handoff")}
                    className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#114b9e] text-[13px] font-bold text-white hover:brightness-110 dark:bg-sky-600"
                  >
                    Continue to IRCTC Handoff
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              {step === "handoff" && (
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setStep("review")}
                    className="h-11 rounded-xl border border-border bg-card px-4 text-[13px] font-semibold hover:bg-secondary/60"
                  >
                    Back
                  </button>
                  <a
                    href="https://www.irctc.co.in/nget/train-search"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      if (user && savedTripId) {
                        void handleSaveTrip("REDIRECTED_TO_IRCTC");
                      }
                    }}
                    className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-success text-[13px] font-bold text-white hover:brightness-110"
                  >
                    Book on Official IRCTC
                    <ExternalLink className="size-4" aria-hidden="true" />
                  </a>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
