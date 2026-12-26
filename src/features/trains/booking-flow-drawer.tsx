"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
  Upload,
  UserPlus,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { fmtDate, fmtDuration, fmtRupees } from "@/lib/format";
import {
  DEMO_BOOKINGS_STORAGE_KEY,
  DEMO_INSURANCE_PER_PAX,
  PAYMENT_MODE_OPTIONS,
  SAVED_DEMO_PASSENGERS,
  berthOptionsForClass,
  computeBookingFare,
  createDemoBookingReceipt,
  fmtRupeesExact,
  type BerthPreference,
  type DemoBookingReceipt,
  type Gender,
  type PassengerInput,
  type PaymentMode,
} from "@/lib/booking";
import { getSavedPassengersForBooking } from "@/lib/profile-store";
import type { ClassFareDetail, TrainSearchEntry } from "@/lib/train-catalog";
import type { SplitOption } from "@/lib/types";

type BookingStep = "passengers" | "review" | "payment" | "ticket";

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
  const defaultClsCode =
    (initialClassCode && train?.classes.some((c) => c.code === initialClassCode)
      ? initialClassCode
      : train?.classes.find((c) => c.code === "SL")?.code ?? train?.classes[0]?.code) ?? "SL";

  const [step, setStep] = useState<BookingStep>("passengers");
  const [selectedClassCode, setSelectedClassCode] = useState<string>(defaultClsCode);
  const [boardingCode, setBoardingCode] = useState<string>(train?.from ?? "");
  const [passengers, setPassengers] = useState<PassengerInput[]>(() => [makePassenger()]);
  const [mobile, setMobile] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [insuranceOpted, setInsuranceOpted] = useState<boolean>(true);
  const [autoUpgrade, setAutoUpgrade] = useState<boolean>(true);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("UPI_QR");
  const [paymentRef, setPaymentRef] = useState<string>("");
  const [customUpiId, setCustomUpiId] = useState<string>("");
  const [qrPreviewSrc, setQrPreviewSrc] = useState<string>("/payment-qr.jpg");
  const [error, setError] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<string | null>(null);
  const [savedPresets, setSavedPresets] = useState<Array<Omit<PassengerInput, "id">>>(SAVED_DEMO_PASSENGERS);
  const [receipt, setReceipt] = useState<DemoBookingReceipt | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      const stored = getSavedPassengersForBooking();
      setSavedPresets(
        stored.map((sp) => ({
          name: sp.name,
          age: sp.age,
          gender: sp.gender,
          berthPreference: sp.berthPreference,
          childNeedsBerth: true,
          nationality: "India",
        }))
      );
    }, 0);
    return () => window.clearTimeout(t);
  }, [open]);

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
        paymentMode,
      });
    }
    // For a 2-leg split ticket (e.g. PPI→ET + ET→BPL), price the combined legs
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
    // Two separate tickets = 2x IRCTC convenience fee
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

  const berthOptions = useMemo(
    () => (cls ? berthOptionsForClass(cls.code) : []),
    [cls]
  );

  const upiDeepLink = useMemo(() => {
    const upi = customUpiId.trim();
    if (!upi || !upi.includes("@") || !fare) return null;
    const params = new URLSearchParams({
      pa: upi,
      pn: "ANURAG PATEL",
      am: fare.grandTotal.toFixed(2),
      cu: "INR",
      tn: `Demo Ticket ${train?.trainNo ?? ""} ${train?.from ?? ""}-${train?.to ?? ""}`,
    });
    return `upi://pay?${params.toString()}`;
  }, [customUpiId, fare, train]);

  const updatePassenger = (id: string, patch: Partial<PassengerInput>) => {
    setPassengers((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    setError(null);
    setErrorField(null);
  };

  const addPassenger = (seed?: Partial<PassengerInput>) => {
    if (passengers.length >= maxPassengers) {
      toast.error(`Maximum ${maxPassengers} passengers allowed per ticket in ${train?.quota ?? "GN"} quota.`);
      return;
    }
    setPassengers((prev) => {
      // Replace single blank starter row when adding a saved preset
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
        return {
          message: `Please enter full name for Passenger ${i + 1}.`,
          fieldId: `pax-name-${p.id}`,
        };
      }
      if (p.age === "" || p.age < 1 || p.age > 120) {
        return {
          message: `Please enter valid age (1–120) for ${p.name || `Passenger ${i + 1}`}.`,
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
      return {
        message: "Please enter a valid 10-digit mobile number.",
        fieldId: "pax-mobile",
      };
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return {
        message: "Please enter a valid email address (or leave it blank).",
        fieldId: "pax-email",
      };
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

  const handleConfirmPayment = () => {
    if (!train || !cls || !fare) return;
    const generated = createDemoBookingReceipt({
      train,
      cls,
      journeyDate,
      boardingCode: boardingCode || train.from,
      boardingName,
      passengers,
      mobile: mobile.trim(),
      email: email.trim(),
      paymentMode,
      paymentRef,
      insuranceOpted,
      fare,
    });
    setReceipt(generated);
    try {
      const raw = localStorage.getItem(DEMO_BOOKINGS_STORAGE_KEY);
      const list = raw ? (JSON.parse(raw) as DemoBookingReceipt[]) : [];
      if (splitOption) {
        // Save BOTH separate leg tickets (e.g., Leg 1: PPI→ET, Leg 2: ET→BPL) into My Bookings
        const [l1, l2] = splitOption.legs;
        const leg1Receipt: DemoBookingReceipt = {
          ...generated,
          pnr: `${generated.pnr}`,
          from: l1.from,
          fromName: train.fromName,
          boardingCode: l1.from,
          boardingName: train.fromName,
          to: l1.to,
          toName: splitOption.junction.name,
          departTime12: l1.departTime,
          arriveTime12: l1.arriveTime,
          arriveDayOffset: l1.arriveDayOffset,
          fare: {
            ...fare,
            grandTotal: Math.round(l1.fare * Math.max(1, fare.payingPassengers) * 100) / 100,
          },
        };
        const leg2Pnr = String(Number(generated.pnr) - 1011);
        const leg2Receipt: DemoBookingReceipt = {
          ...generated,
          pnr: leg2Pnr,
          bookingId: `${generated.bookingId}-L2`,
          from: l2.from,
          fromName: splitOption.junction.name,
          boardingCode: l2.from,
          boardingName: splitOption.junction.name,
          to: l2.to,
          toName: train.toName,
          departTime12: l2.departTime,
          arriveTime12: l2.arriveTime,
          arriveDayOffset: l2.arriveDayOffset,
          fare: {
            ...fare,
            grandTotal: Math.round(l2.fare * Math.max(1, fare.payingPassengers) * 100) / 100,
          },
        };
        localStorage.setItem(
          DEMO_BOOKINGS_STORAGE_KEY,
          JSON.stringify([leg1Receipt, leg2Receipt, ...list].slice(0, 20))
        );
      } else {
        localStorage.setItem(
          DEMO_BOOKINGS_STORAGE_KEY,
          JSON.stringify([generated, ...list].slice(0, 20))
        );
      }
    } catch {
      /* ignore storage errors */
    }
    setStep("ticket");
    toast.success(
      splitOption
        ? "Both split tickets (Leg 1 + Leg 2) saved to My Bookings!"
        : "Demo ticket generated!"
    );
  };

  const handleQrUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setQrPreviewSrc(reader.result);
        toast.success("Custom QR code updated for this session");
      }
    };
    reader.readAsDataURL(file);
  };

  const copyText = async (value: string, key: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      toast.success(msg);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  const buildTicketCopyText = (r: DemoBookingReceipt) =>
    [
      "DEMO E-TICKET (NOT VALID FOR REAL TRAVEL)",
      `PNR: ${r.pnr} · Booking ID: ${r.bookingId}`,
      `${r.trainNo} ${r.trainName} (${r.travelClass} · ${r.quota})`,
      `${r.boardingName} (${r.boardingCode}) ${r.departTime12} → ${r.toName} (${r.to}) ${r.arriveTime12}`,
      `Date: ${fmtDate(r.journeyDate)} · Mobile: ${r.mobile}`,
      "",
      "Passengers:",
      ...r.passengers.map(
        (p, i) =>
          `  ${i + 1}. ${p.name} (${p.age}/${p.gender[0]}) — ${p.status} ${p.coach !== "—" ? `${p.coach}/${p.berthNo} ${p.berthType}` : p.berthType}`
      ),
      "",
      `Ticket + GST (${r.fare.gstRatePct}%): ${fmtRupeesExact(r.fare.ticketTotalWithGst)}`,
      `Demo Insurance: ${fmtRupeesExact(r.fare.insuranceTotal)}${r.insurancePolicyNo ? ` (${r.insurancePolicyNo})` : ""}`,
      `Convenience Fee: ${fmtRupeesExact(r.fare.convenienceTotal)}`,
      `Total Paid (${r.paymentMode}): ${fmtRupeesExact(r.fare.grandTotal)}`,
      `Ref: ${r.paymentRef}`,
    ].join("\n");

  const STEPS: { id: BookingStep; label: string }[] = [
    { id: "passengers", label: "Passengers" },
    { id: "review", label: "Review & GST" },
    { id: "payment", label: "Payment QR" },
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
            className="fixed inset-0 z-[60] bg-ink/55 backdrop-blur-[3px]"
            aria-hidden="true"
          />
          <motion.div
            key="booking-panel"
            role="dialog"
            aria-modal="true"
            aria-label={`Book ticket for ${train.trainNo} ${train.trainName}`}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 300, damping: 32 }}
            className="fixed inset-y-0 right-0 z-[60] flex w-full max-w-2xl flex-col overflow-hidden border-l border-border bg-background shadow-lift"
          >
            {/* Header inspired by IRCTC Passenger Details screen */}
            <div className="shrink-0 bg-gradient-to-r from-[#114b9e] via-[#1b5cb8] to-[#0f766e] px-5 pb-4 pt-4 text-white">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (step === "review") setStep("passengers");
                      else if (step === "payment") setStep("review");
                      else onClose();
                    }}
                    aria-label={step === "passengers" || step === "ticket" ? "Close booking flow" : "Go back"}
                    className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-white/15 hover:bg-white/25"
                  >
                    <ArrowLeft className="size-4" aria-hidden="true" />
                  </button>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/80">
                      {step === "passengers" && "Passenger Details"}
                      {step === "review" && "Review Journey & GST Fare"}
                      {step === "payment" && "Payment Mode & Scan QR"}
                      {step === "ticket" && "Booking Confirmation (Demo)"}
                    </p>
                    <h2 className="font-display text-[17px] font-bold leading-tight sm:text-lg">
                      {train.trainName} ({train.trainNo})
                    </h2>
                    <p className="text-[12px] text-white/85">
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
              <div className="mt-3.5 grid grid-cols-4 gap-1.5">
                {STEPS.map((s, i) => {
                  const canJump =
                    step !== "ticket" &&
                    (i < stepIndex || (i === 1 && step === "passengers"));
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
                        "text-center transition-opacity",
                        canJump ? "cursor-pointer hover:opacity-100" : "cursor-default"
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
                          "mt-1 block text-[10px] font-semibold sm:text-[10.5px]",
                          i === stepIndex ? "text-white" : "text-white/70"
                        )}
                      >
                        {i + 1}. {s.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Honest Demo Notice */}
            <div className="shrink-0 border-b border-warning/30 bg-warning/10 px-5 py-2 text-[11px] font-medium text-warning">
              Demo / Simulated Booking Flow — fake insurance &amp; demo PNR only; NOT an official IRCTC ticket.
            </div>

            {splitOption && (
              <div className="shrink-0 border-b border-success/30 bg-success/10 px-5 py-2 text-[11.5px] font-semibold text-success">
                Split Journey (2 Tickets · Same Train):{" "}
                <span className="font-mono">
                  {splitOption.legs[0].from}→{splitOption.legs[0].to} (₹{splitOption.legs[0].fare}) +{" "}
                  {splitOption.legs[1].from}→{splitOption.legs[1].to} (₹{splitOption.legs[1].fare})
                </span>{" "}
                via {splitOption.junction.name} ({splitOption.junction.haltMin}m halt)
              </div>
            )}

            {/* Scrollable Step Content */}
            <div ref={scrollRef} className="scroll-thin min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
              {/* ============ STEP 1: PASSENGERS ============ */}
              {step === "passengers" && (
                <div className="space-y-4">
                  {/* Train Summary Card (compact on mobile so passenger form shows immediately) */}
                  <div className="rounded-2xl border border-border bg-card p-3 shadow-sm sm:p-4">
                    <div className="grid grid-cols-[auto_1fr_auto] items-center gap-3">
                      <div>
                        <p className="font-mono text-base font-bold">{train.departTime12}</p>
                        <p className="text-[11.5px] font-semibold text-foreground">{train.fromName}</p>
                        <p className="font-mono text-[11px] text-muted-foreground">({train.from})</p>
                      </div>
                      <div className="flex flex-col items-center">
                        <span className="text-[11px] font-medium text-muted-foreground">
                          — {fmtDuration(train.durationMin)} —
                        </span>
                        <span className="mt-1 rounded-full bg-secondary px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-secondary-foreground">
                          {cls.name} ({cls.code}) · {train.quota}
                        </span>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-base font-bold">
                          {train.arriveTime12}
                          {train.arriveDayOffset > 0 && (
                            <sup className="ml-0.5 text-[10px] text-warning">+{train.arriveDayOffset}</sup>
                          )}
                        </p>
                        <p className="text-[11.5px] font-semibold text-foreground">{train.toName}</p>
                        <p className="font-mono text-[11px] text-muted-foreground">({train.to})</p>
                      </div>
                    </div>

                    {/* Class switcher + Boarding Station */}
                    <div className="mt-3.5 grid gap-3 border-t border-border/60 pt-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="booking-class"
                          className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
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
                          className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-[12.5px] font-semibold"
                        >
                          {train.classes.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.code} · {c.shortName} — {fmtRupees(c.totalFare)} ({c.status}
                              {c.count != null ? ` ${c.count}` : ""})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="boarding-station"
                          className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
                        >
                          Boarding Station
                        </label>
                        <select
                          id="boarding-station"
                          value={boardingCode}
                          onChange={(e) => setBoardingCode(e.target.value)}
                          className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-[12.5px] font-semibold"
                        >
                          {boardingStops.length > 0 ? (
                            boardingStops.map((st) => (
                              <option key={st.code} value={st.code}>
                                {st.name} ({st.code}) — {st.depTime ?? st.arrTime}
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

                  {/* Select Passenger header */}
                  <div id="pax-section" className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="flex items-center gap-2 text-[14px] font-semibold">
                        <Users className="size-4 text-primary" aria-hidden="true" />
                        Passengers ({passengers.length}/{maxPassengers})
                      </h3>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => addPassenger()}
                          className="inline-flex items-center gap-1 rounded-full bg-[#114b9e] px-3 py-1 text-[11.5px] font-semibold text-white hover:brightness-110 dark:bg-sky-600"
                        >
                          <UserPlus className="size-3.5" aria-hidden="true" />
                          + Add New
                        </button>
                      </div>
                    </div>

                    {/* Quick Saved Demo Presets */}
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-medium text-muted-foreground">
                        + Add Saved:
                      </span>
                      {savedPresets.map((sp) => (
                        <button
                          key={`${sp.name}-${sp.age}`}
                          type="button"
                          onClick={() => addPassenger(sp)}
                          className="rounded-full border border-border bg-secondary/40 px-2.5 py-0.5 text-[11px] font-medium hover:border-primary/50 hover:bg-accent/50"
                        >
                          {sp.name} ({sp.age}/{sp.gender[0]})
                        </button>
                      ))}
                    </div>

                    {/* Passenger Input Rows */}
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
                          <div
                            key={p.id}
                            className="rounded-xl border border-border/80 bg-secondary/20 p-3.5"
                          >
                            <div className="mb-2.5 flex items-center justify-between gap-2">
                              <span className="text-[12px] font-bold text-foreground">
                                Passenger {idx + 1}
                                {isInfant && (
                                  <span className="ml-2 rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-semibold text-success">
                                    Free (Under 5)
                                  </span>
                                )}
                                {isChild && (
                                  <span className="ml-2 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
                                    Child (5–11)
                                  </span>
                                )}
                                {isSenior && (
                                  <span className="ml-2 rounded-full bg-warning/15 px-2 py-0.5 text-[10px] font-semibold text-warning">
                                    Sr. Citizen LB Priority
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

                            <div className="grid gap-2.5 sm:grid-cols-[1fr_84px]">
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

                            <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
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
                                        "h-9 rounded-lg border text-[11.5px] font-semibold transition-colors",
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
                                  Seat / Berth Preference
                                </label>
                                <select
                                  value={p.berthPreference}
                                  disabled={isInfant}
                                  onChange={(e) =>
                                    updatePassenger(p.id, {
                                      berthPreference: e.target.value as BerthPreference,
                                    })
                                  }
                                  className="h-9 w-full rounded-lg border border-input bg-card px-2.5 text-[12.5px] font-medium disabled:opacity-60"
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
                              <label className="mt-2.5 flex cursor-pointer items-center gap-2 text-[12px] text-foreground">
                                <input
                                  type="checkbox"
                                  checked={p.childNeedsBerth}
                                  onChange={(e) =>
                                    updatePassenger(p.id, { childNeedsBerth: e.target.checked })
                                  }
                                  className="size-4 accent-[#114b9e]"
                                />
                                Full berth required (uncheck for Half Base Fare without separate berth)
                              </label>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <p className="mt-2.5 text-[11px] leading-relaxed text-muted-foreground">
                      *Children under 5 years of age shall be carried free and no separate berth is allotted.
                    </p>
                  </div>

                  {/* Contact Details */}
                  <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                    <h3 className="flex items-center gap-2 text-[14px] font-semibold">
                      <Smartphone className="size-4 text-primary" aria-hidden="true" />
                      Contact Details
                    </h3>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="pax-mobile"
                          className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
                        >
                          Mobile Number *
                        </label>
                        <input
                          id="pax-mobile"
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          value={mobile}
                          placeholder="10-digit mobile number"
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
                          className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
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

                  {/* Fake / Demo Travel Insurance */}
                  <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="flex items-center gap-2 text-[14px] font-semibold">
                        <ShieldCheck className="size-4 text-success" aria-hidden="true" />
                        Travel Insurance (Demo / Fake Policy)
                      </h3>
                      <span className="rounded-full border border-warning/40 bg-warning/10 px-2 py-0.5 font-mono text-[10px] font-bold text-warning">
                        ₹{DEMO_INSURANCE_PER_PAX.toFixed(2)}/pax
                      </span>
                    </div>
                    <p className="mt-1 text-[11.5px] text-muted-foreground">
                      Simulated IRCTC-style travel insurance cover (Accidental Death ₹10L, Hospitalization ₹2L). No real policy is issued.
                    </p>
                    <div className="mt-3 space-y-2">
                      <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-secondary/20 px-3 py-2.5 text-[12.5px] font-medium hover:border-primary/40">
                        <input
                          type="radio"
                          name="demo-insurance"
                          checked={insuranceOpted}
                          onChange={() => setInsuranceOpted(true)}
                          className="size-4 accent-emerald-600"
                        />
                        <span>
                          Yes, add Demo Travel Insurance{" "}
                          <strong className="font-mono">
                            ({fmtRupeesExact(DEMO_INSURANCE_PER_PAX * fare.payingPassengers)})
                          </strong>
                        </span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-secondary/20 px-3 py-2.5 text-[12.5px] font-medium hover:border-primary/40">
                        <input
                          type="radio"
                          name="demo-insurance"
                          checked={!insuranceOpted}
                          onChange={() => setInsuranceOpted(false)}
                          className="size-4 accent-emerald-600"
                        />
                        <span>No, I don&apos;t want travel insurance</span>
                      </label>
                    </div>

                    <label className="mt-3 flex cursor-pointer items-center gap-2 border-t border-border/60 pt-3 text-[12px] text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={autoUpgrade}
                        onChange={(e) => setAutoUpgrade(e.target.checked)}
                        className="size-4 accent-[#114b9e]"
                      />
                      Consider for Free Auto-Upgradation (e.g. SL → 3A / 3A → 2A)
                    </label>
                  </div>

                  {!train.runsOnSelectedDate && (
                    <p className="rounded-xl border border-warning/35 bg-warning/10 px-3 py-2 text-[11.5px] font-medium text-warning">
                      Note: {train.trainNo} does not run on {fmtDate(journeyDate)} — you can still test the full demo booking flow.
                    </p>
                  )}
                </div>
              )}

              {/* ============ STEP 2: REVIEW & GST FARE ============ */}
              {step === "review" && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                    <h3 className="text-[14px] font-semibold">Journey &amp; Boarding Summary</h3>
                    <div className="mt-2 grid gap-2 text-[12.5px] sm:grid-cols-2">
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
                          {boardingCode || train.from} → {train.to} ({train.departTime12}–{train.arriveTime12})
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

                  {/* Passengers list */}
                  <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
                    <div className="bg-secondary/50 px-4 py-2.5 text-[12.5px] font-semibold">
                      Passenger List ({fare.totalPassengers})
                    </div>
                    <div className="divide-y divide-border/60">
                      {fare.lines.map((line, i) => (
                        <div
                          key={line.passenger.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-[12.5px]"
                        >
                          <div>
                            <p className="font-semibold">
                              {i + 1}. {line.passenger.name}
                            </p>
                            <p className="text-[11.5px] text-muted-foreground">
                              {line.passenger.age} yrs · {line.passenger.gender} · Pref:{" "}
                              <strong>{line.passenger.berthPreference}</strong>
                            </p>
                          </div>
                          <div className="text-right font-mono">
                            <p className="font-bold">{fmtRupeesExact(line.total)}</p>
                            <p className="text-[10.5px] text-muted-foreground">
                              {line.fareType === "FREE_INFANT"
                                ? "Free Infant"
                                : line.fareType === "HALF_CHILD"
                                  ? "Child Half Fare"
                                  : "Full Fare"}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Complete Fare Breakup with GST & Insurance */}
                  <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                    <h3 className="text-[14px] font-semibold">
                      Complete Fare Breakup (incl. GST &amp; Insurance)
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
                          Ticket GST ({fare.gstRatePct}% {cls.isAC ? "on AC class" : "exempt Non-AC"})
                        </dt>
                        <dd className="font-semibold">{fmtRupeesExact(fare.gstTotal)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="font-sans text-muted-foreground">
                          Demo Travel Insurance ({fare.insuranceOpted ? `${fare.payingPassengers} × ₹0.45` : "Not opted"})
                        </dt>
                        <dd>{fmtRupeesExact(fare.insuranceTotal)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="font-sans text-muted-foreground">
                          IRCTC Convenience Fee ({paymentMode === "UPI_QR" ? "UPI" : paymentMode}) + 18% GST
                        </dt>
                        <dd>{fmtRupeesExact(fare.convenienceTotal)}</dd>
                      </div>
                      <div className="flex justify-between rounded-xl bg-[#114b9e]/10 px-3.5 py-2.5 text-[15.5px] font-bold text-[#0f3f88] dark:bg-sky-500/20 dark:text-sky-200">
                        <dt className="font-sans">Total Payable Amount</dt>
                        <dd>{fmtRupeesExact(fare.grandTotal)}</dd>
                      </div>
                    </dl>
                  </div>
                </div>
              )}

              {/* ============ STEP 3: PAYMENT MODE & ADDED QR ============ */}
              {step === "payment" && (
                <div className="space-y-4">
                  {/* Payable Banner */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#114b9e]/30 bg-[#e8f1ff] px-4 py-3.5 dark:border-sky-400/35 dark:bg-sky-500/15">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0f3f88] dark:text-sky-300">
                        Total Amount Payable (incl. GST + Insurance + Fee)
                      </p>
                      <p className="font-mono text-2xl font-extrabold text-[#0f3f88] dark:text-white">
                        {fmtRupeesExact(fare.grandTotal)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(fare.grandTotal.toFixed(2), "amount", "Exact amount copied!")
                      }
                      className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-[12px] font-semibold text-[#114b9e] shadow-sm hover:brightness-95 dark:bg-card dark:text-sky-200"
                    >
                      {copiedKey === "amount" ? (
                        <Check className="size-3.5 text-success" aria-hidden="true" />
                      ) : (
                        <Copy className="size-3.5" aria-hidden="true" />
                      )}
                      {copiedKey === "amount" ? "Copied" : "Copy Amount"}
                    </button>
                  </div>

                  {/* Payment Mode Picker */}
                  <div className="space-y-2">
                    <p className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Choose Payment Mode
                    </p>
                    {PAYMENT_MODE_OPTIONS.map((mode) => {
                      const active = paymentMode === mode.id;
                      const Icon =
                        mode.id === "UPI_QR"
                          ? QrCode
                          : mode.id === "WALLET"
                            ? Wallet
                            : CreditCard;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => setPaymentMode(mode.id)}
                          className={cn(
                            "flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition-all",
                            active
                              ? "border-[#114b9e] bg-[#e8f1ff]/50 ring-1 ring-[#114b9e]/30 dark:border-sky-400 dark:bg-sky-500/15"
                              : "border-border bg-card hover:border-primary/40"
                          )}
                        >
                          <span
                            className={cn(
                              "grid size-10 shrink-0 place-items-center rounded-xl",
                              active
                                ? "bg-[#114b9e] text-white dark:bg-sky-500"
                                : "bg-secondary text-muted-foreground"
                            )}
                          >
                            <Icon className="size-5" aria-hidden="true" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-[13.5px] font-semibold">{mode.title}</span>
                              {mode.badge && (
                                <span className="rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-bold text-success">
                                  {mode.badge}
                                </span>
                              )}
                            </div>
                            <p className="text-[11.5px] text-muted-foreground">{mode.subtitle}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Added PhonePe QR Section */}
                  {paymentMode === "UPI_QR" && (
                    <div className="overflow-hidden rounded-2xl border border-[#5f259f]/30 bg-card p-4 text-center shadow-sm">
                      <div className="inline-flex items-center gap-1.5 rounded-full bg-[#5f259f]/10 px-3 py-1 text-[11.5px] font-bold text-[#5f259f] dark:bg-purple-500/20 dark:text-purple-200">
                        <QrCode className="size-3.5" aria-hidden="true" />
                        Scan &amp; Pay Exact Amount: {fmtRupeesExact(fare.grandTotal)}
                      </div>

                      <div className="mx-auto mt-3 max-w-[270px] overflow-hidden rounded-2xl border border-border bg-white p-2 shadow-sm">
                        <img
                          src={qrPreviewSrc}
                          alt="Added PhonePe QR Code for payment"
                          className="h-auto w-full rounded-xl object-contain"
                        />
                      </div>

                      <p className="mt-2.5 text-[12px] font-semibold text-foreground">
                        Pay exactly{" "}
                        <span className="font-mono text-[#5f259f] dark:text-purple-300">
                          {fmtRupeesExact(fare.grandTotal)}
                        </span>{" "}
                        in PhonePe / GPay / Paytm
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        Aapka uploaded PhonePe QR static image hai — app mein exact amount{" "}
                        <strong>{fare.grandTotal.toFixed(2)}</strong> enter karke pay karein.
                      </p>

                      {/* Optional custom UPI ID for exact-amount deep link */}
                      <div className="mt-3 rounded-xl border border-border/70 bg-secondary/25 p-3 text-left">
                        <label
                          htmlFor="upi-id-optional"
                          className="mb-1 block text-[11px] font-semibold text-muted-foreground"
                        >
                          Optional: Enter UPI ID to launch app with exact {fmtRupeesExact(fare.grandTotal)} pre-filled
                        </label>
                        <div className="flex flex-wrap gap-2">
                          <input
                            id="upi-id-optional"
                            type="text"
                            value={customUpiId}
                            placeholder="e.g. anurag@ybl"
                            onChange={(e) => setCustomUpiId(e.target.value)}
                            className="h-9 flex-1 rounded-lg border border-input bg-card px-2.5 font-mono text-[12px]"
                          />
                          {upiDeepLink && (
                            <a
                              href={upiDeepLink}
                              className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#5f259f] px-3 text-[12px] font-semibold text-white hover:brightness-110"
                            >
                              Open UPI App
                              <ExternalLink className="size-3.5" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      </div>

                      {/* Replace QR image + UTR ref */}
                      <div className="mt-3 grid gap-2.5 text-left sm:grid-cols-[1fr_auto]">
                        <input
                          type="text"
                          value={paymentRef}
                          placeholder="Enter UTR / Transaction Ref (optional for demo)"
                          onChange={(e) => setPaymentRef(e.target.value)}
                          className="h-9 rounded-lg border border-input bg-background px-3 font-mono text-[12px]"
                        />
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border bg-secondary/40 px-3 text-[12px] font-medium hover:bg-secondary"
                        >
                          <Upload className="size-3.5" aria-hidden="true" />
                          Change QR
                        </button>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleQrUpload}
                        />
                      </div>
                    </div>
                  )}

                  {paymentMode !== "UPI_QR" && (
                    <div className="rounded-2xl border border-border bg-card p-4 text-[12.5px] shadow-sm">
                      <p className="font-semibold">
                        Simulated {paymentMode === "WALLET" ? "IRCTC eWallet" : paymentMode === "CARD" ? "Card" : "Net Banking"} Checkout
                      </p>
                      <p className="mt-1 text-muted-foreground">
                        Safety ke liye yahan real card number / CVV / bank password nahi liya jata. Button dabane par{" "}
                        <strong className="font-mono text-foreground">{fmtRupeesExact(fare.grandTotal)}</strong>{" "}
                        ka demo payment confirm ho jayega.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* ============ STEP 4: DEMO E-TICKET RECEIPT ============ */}
              {step === "ticket" && receipt && (
                <div className="space-y-4">
                  <div className="rounded-2xl border-2 border-dashed border-success/50 bg-success/8 p-4 text-center">
                    <CheckCircle2 className="mx-auto size-10 text-success" aria-hidden="true" />
                    <h3 className="mt-2 font-display text-lg font-bold text-success">
                      Demo Ticket Confirmed!
                    </h3>
                    <p className="mt-0.5 text-[11.5px] font-semibold uppercase tracking-wider text-warning">
                      NOT VALID FOR REAL RAIL TRAVEL · SIMULATED RECEIPT
                    </p>
                    <p className="mt-2 font-mono text-xl font-extrabold tracking-widest text-foreground">
                      PNR: {receipt.pnr}
                    </p>
                    <p className="text-[11.5px] text-muted-foreground">
                      Booking ID: {receipt.bookingId} · {receipt.bookedAt}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                    <div className="flex flex-wrap justify-between gap-2 border-b border-border/60 pb-3">
                      <div>
                        <p className="font-display text-base font-bold">
                          {receipt.trainNo} · {receipt.trainName}
                        </p>
                        <p className="text-[12px] text-muted-foreground">
                          {receipt.boardingName} ({receipt.boardingCode}) → {receipt.toName} ({receipt.to})
                        </p>
                      </div>
                      <div className="text-right text-[12px]">
                        <p className="font-semibold">{fmtDate(receipt.journeyDate)}</p>
                        <p className="font-mono text-muted-foreground">
                          {receipt.departTime12} → {receipt.arriveTime12}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 space-y-2">
                      {receipt.passengers.map((p, i) => (
                        <div
                          key={`${p.name}-${i}`}
                          className="flex items-center justify-between gap-2 rounded-xl bg-secondary/35 px-3 py-2 text-[12.5px]"
                        >
                          <div>
                            <p className="font-semibold">
                              {i + 1}. {p.name}{" "}
                              <span className="font-normal text-muted-foreground">
                                ({p.age}/{p.gender[0]})
                              </span>
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              Requested: {p.requestedBerth} · {p.fareType}
                            </p>
                          </div>
                          <div className="text-right font-mono">
                            <span className="rounded bg-success/15 px-1.5 py-0.5 text-[11px] font-bold text-success">
                              {p.status}
                            </span>
                            <p className="mt-0.5 text-[11px] font-semibold">
                              {p.coach !== "—" ? `${p.coach} / ${p.berthNo} (${p.berthType})` : p.berthType}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>

                    <dl className="mt-3.5 space-y-1.5 border-t border-border/60 pt-3 font-mono text-[12.5px]">
                      <div className="flex justify-between">
                        <dt className="font-sans text-muted-foreground">
                          Ticket Fare + GST ({receipt.fare.gstRatePct}%)
                        </dt>
                        <dd>{fmtRupeesExact(receipt.fare.ticketTotalWithGst)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="font-sans text-muted-foreground">
                          Demo Insurance{" "}
                          {receipt.insurancePolicyNo && (
                            <span className="text-[10.5px]">({receipt.insurancePolicyNo})</span>
                          )}
                        </dt>
                        <dd>{fmtRupeesExact(receipt.fare.insuranceTotal)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="font-sans text-muted-foreground">
                          Convenience Fee ({receipt.paymentMode})
                        </dt>
                        <dd>{fmtRupeesExact(receipt.fare.convenienceTotal)}</dd>
                      </div>
                      <div className="flex justify-between pt-1.5 text-[14.5px] font-bold text-success">
                        <dt className="font-sans">Total Paid</dt>
                        <dd>{fmtRupeesExact(receipt.fare.grandTotal)}</dd>
                      </div>
                      <p className="pt-1 font-sans text-[11px] text-muted-foreground">
                        Payment Ref: <strong className="font-mono">{receipt.paymentRef}</strong> · Mobile:{" "}
                        <strong className="font-mono">{receipt.mobile}</strong>
                      </p>
                    </dl>
                  </div>
                </div>
              )}
            </div>

            {/* Sticky Bottom Bar */}
            <div className="shrink-0 border-t border-border bg-card px-4 py-3 sm:px-6 sm:py-3.5">
              {step === "passengers" && error && (
                <p
                  role="alert"
                  className="mb-2.5 rounded-lg border border-danger/35 bg-danger/10 px-3 py-1.5 text-[12px] font-semibold text-danger"
                >
                  {error}
                </p>
              )}
              {step === "passengers" && (
                <div className="flex items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Total ({fare.payingPassengers} pax · GST + Ins.)
                    </p>
                    <p className="font-mono text-base font-extrabold text-foreground sm:text-lg">
                      {fmtRupeesExact(fare.grandTotal)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleGoToReview}
                    className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-[#d85046] px-4 text-[12.5px] font-bold text-white shadow-sm transition-all hover:brightness-110 sm:px-5 sm:text-[13.5px]"
                  >
                    <span className="sm:hidden">Review Details</span>
                    <span className="hidden sm:inline">REVIEW JOURNEY DETAILS</span>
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
                    onClick={() => setStep("payment")}
                    className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#114b9e] text-[13.5px] font-bold text-white hover:brightness-110 dark:bg-sky-600"
                  >
                    Proceed to Pay {fmtRupeesExact(fare.grandTotal)}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              {step === "payment" && (
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setStep("review")}
                    className="h-11 rounded-xl border border-border bg-card px-4 text-[13px] font-semibold hover:bg-secondary/60"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmPayment}
                    className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-success text-[13.5px] font-bold text-white hover:brightness-110"
                  >
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                    I Paid {fmtRupeesExact(fare.grandTotal)} — Confirm Ticket
                  </button>
                </div>
              )}

              {step === "ticket" && receipt && (
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => copyText(buildTicketCopyText(receipt), "ticket", "Demo ticket copied!")}
                    className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border bg-card text-[12.5px] font-semibold hover:bg-secondary/60"
                  >
                    {copiedKey === "ticket" ? (
                      <Check className="size-4 text-success" aria-hidden="true" />
                    ) : (
                      <Copy className="size-4" aria-hidden="true" />
                    )}
                    Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border bg-card text-[12.5px] font-semibold hover:bg-secondary/60"
                  >
                    <Printer className="size-4" aria-hidden="true" />
                    Print
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="h-10 rounded-xl bg-[#114b9e] text-[12.5px] font-bold text-white hover:brightness-110 dark:bg-sky-600"
                  >
                    Done
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
