"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  CircleX,
  FileText,
  Home,
  LogOut,
  MoreHorizontal,
  ReceiptIndianRupee,
  RefreshCcw,
  ShieldCheck,
  Ticket,
  TrainFront,
  Trash2,
  UserPlus,
  UserRound,
  Users,
  UtensilsCrossed,
  Wallet,
  X,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { useAuth } from "@/features/auth/use-auth";
import { fmtDate, getInitials } from "@/lib/format";
import { fmtRupeesExact, type BerthPreference, type Gender } from "@/lib/booking";
import {
  EPANTRY_MENU,
  TDR_REASONS,
  addSampleFailedTxn,
  cancelBookingTicket,
  fileTdrRequest,
  loadProfileData,
  placeFoodOrder,
  saveMasterPassengers,
  type ProfileData,
  type SavedPassenger,
} from "@/lib/profile-store";
import { cn } from "@/lib/utils";

type TxnSection =
  | "menu"
  | "last"
  | "bookings"
  | "food"
  | "failed"
  | "cancelled"
  | "tdr"
  | "refunds";

type MainTab = "transactions" | "passengers" | "account";

const EMPTY_DATA: ProfileData = {
  bookings: [],
  cancelled: [],
  foodOrders: [],
  failedTxns: [],
  tdrs: [],
  refunds: [],
  savedPassengers: [],
  walletBalance: 2500,
};

export default function ProfilePage() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [data, setData] = useState<ProfileData>(EMPTY_DATA);
  const [mainTab, setMainTab] = useState<MainTab>("transactions");
  const [section, setSection] = useState<TxnSection>("menu");

  // Modal state for E-Pantry / TDR / Add Passenger
  const [foodTarget, setFoodTarget] = useState<{
    pnr: string;
    trainNo: string;
    stationName: string;
  } | null>(null);
  const [tdrTarget, setTdrTarget] = useState<{
    pnr: string;
    trainNo: string;
    refundEstimate: number;
  } | null>(null);
  const [tdrReason, setTdrReason] = useState<string>(TDR_REASONS[0]);
  const [cancelTarget, setCancelTarget] = useState<ProfileData["bookings"][number] | null>(null);

  const [newPax, setNewPax] = useState({
    name: "",
    age: "",
    gender: "Male" as Gender,
    berthPreference: "LB" as BerthPreference,
    idType: "Aadhaar" as SavedPassenger["idType"],
    idLast4: "",
  });

  useEffect(() => {
    const id = window.setTimeout(() => {
      setData(loadProfileData());
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  const displayName = user?.name ?? "Guest Traveller";
  const initials = user ? getInitials(user.name) : "GT";

  const handleConfirmCancel = () => {
    if (!cancelTarget) return;
    const pnr = cancelTarget.pnr;
    const updated = cancelBookingTicket(pnr);
    setData(updated);
    setCancelTarget(null);
    toast.success(`Ticket PNR ${pnr} cancelled — refund processed to Wallet & Refund History!`);
  };

  const handleOrderMeal = (mealName: string, price: number) => {
    const target = foodTarget ?? {
      pnr: data.bookings[0]?.pnr ?? "DEMO0001",
      trainNo: data.bookings[0]?.trainNo ?? "11061",
      stationName: data.bookings[0]?.toName ?? "Jabalpur",
    };
    const updated = placeFoodOrder({
      pnr: target.pnr,
      trainNo: target.trainNo,
      stationName: target.stationName,
      mealName,
      price,
      qty: 1,
    });
    setData(updated);
    setFoodTarget(null);
    toast.success(`${mealName} ordered (Demo E-pantry)!`);
  };

  const handleSubmitTdr = () => {
    if (!tdrTarget) return;
    const updated = fileTdrRequest({
      pnr: tdrTarget.pnr,
      trainNo: tdrTarget.trainNo,
      reason: tdrReason,
      refundEstimate: tdrTarget.refundEstimate,
    });
    setData(updated);
    setTdrTarget(null);
    toast.success("TDR filed! Check TDR History & Refund History.");
  };

  const handleAddPassenger = (e: React.FormEvent) => {
    e.preventDefault();
    const ageNum = Number(newPax.age);
    if (newPax.name.trim().length < 2) {
      toast.error("Enter passenger full name.");
      return;
    }
    if (!Number.isFinite(ageNum) || ageNum < 1 || ageNum > 120) {
      toast.error("Enter valid age (1–120).");
      return;
    }
    const created: SavedPassenger = {
      id: `saved-${Date.now()}`,
      name: newPax.name.trim(),
      age: ageNum,
      gender: newPax.gender,
      berthPreference: newPax.berthPreference,
      idType: newPax.idType,
      idLast4: newPax.idLast4.replace(/\D/g, "").slice(0, 4) || "0000",
    };
    const nextList = [...data.savedPassengers, created];
    saveMasterPassengers(nextList);
    setData((d) => ({ ...d, savedPassengers: nextList }));
    setNewPax({
      name: "",
      age: "",
      gender: "Male",
      berthPreference: "LB",
      idType: "Aadhaar",
      idLast4: "",
    });
    toast.success(`${created.name} saved to Master Passenger List!`);
  };

  const handleDeletePassenger = (id: string) => {
    const nextList = data.savedPassengers.filter((p) => p.id !== id);
    saveMasterPassengers(nextList);
    setData((d) => ({ ...d, savedPassengers: nextList }));
    toast.success("Passenger removed.");
  };

  const TXN_MENU_ITEMS: Array<{
    id: Exclude<TxnSection, "menu">;
    label: string;
    icon: typeof ReceiptIndianRupee;
    count?: number;
  }> = [
    { id: "last", label: "Last Transaction", icon: ReceiptIndianRupee },
    { id: "bookings", label: "My Bookings", icon: Ticket, count: data.bookings.length },
    {
      id: "food",
      label: "Booked Food History - E-pantry",
      icon: UtensilsCrossed,
      count: data.foodOrders.length,
    },
    {
      id: "failed",
      label: "Failed Transactions",
      icon: CircleX,
      count: data.failedTxns.length,
    },
    {
      id: "cancelled",
      label: "Cancelled Tickets",
      icon: AlertTriangle,
      count: data.cancelled.length,
    },
    { id: "tdr", label: "TDR History", icon: FileText, count: data.tdrs.length },
    {
      id: "refunds",
      label: "Ticket Refund History",
      icon: RefreshCcw,
      count: data.refunds.length,
    },
  ];

  const sectionTitle =
    section === "menu"
      ? "MY TRANSACTIONS"
      : TXN_MENU_ITEMS.find((i) => i.id === section)?.label.toUpperCase() ?? "MY TRANSACTIONS";

  const lastTxnBooking = data.bookings[0];

  return (
    <div className="flex min-h-dvh flex-col bg-background pb-20 text-foreground">
      <SiteHeader />

      {/* IRCTC-style Coral/Orange Gradient Sub-Header */}
      <div className="bg-gradient-to-r from-[#eb6645] via-[#f07d50] to-[#f49556] text-white shadow-sm">
        <div className="mx-auto max-w-3xl px-4 pb-5 pt-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                if (mainTab === "transactions" && section !== "menu") {
                  setSection("menu");
                } else {
                  router.push("/trains");
                }
              }}
              className="grid size-9 place-items-center rounded-full bg-white/15 hover:bg-white/25"
              aria-label="Go back"
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <h1 className="font-display text-base font-bold tracking-wider sm:text-lg">
              {mainTab === "transactions"
                ? sectionTitle
                : mainTab === "passengers"
                  ? "MASTER PASSENGERS"
                  : "MY ACCOUNT"}
            </h1>
            <Link
              href="/trains"
              className="rounded-full bg-white/20 px-3 py-1 text-[11.5px] font-semibold hover:bg-white/30"
            >
              Book
            </Link>
          </div>

          {/* Profile Summary Card */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-black/15 p-3.5 backdrop-blur-sm">
            <div className="flex items-center gap-3">
              <div className="grid size-12 shrink-0 place-items-center rounded-full border-2 border-white/60 bg-white/20 font-mono text-base font-bold text-white">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="truncate font-display text-[16px] font-bold leading-tight">
                  {displayName}
                </p>
                <p className="truncate text-[12px] text-white/85">
                  {user ? `${user.email} · ${user.mobile}` : "Sign in to sync your profile"}
                </p>
                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold">
                  <ShieldCheck className="size-3" aria-hidden="true" />
                  {user ? "Verified Account" : "Guest Demo Mode"}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-xl bg-white/15 px-3 py-2 text-right">
              <Wallet className="size-4 text-white/90" aria-hidden="true" />
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wider text-white/80">
                  Demo eWallet
                </p>
                <p className="font-mono text-sm font-bold">{fmtRupeesExact(data.walletBalance)}</p>
              </div>
            </div>
          </div>

          {/* Quick Stats Strip */}
          <div className="mt-3 grid grid-cols-4 gap-2 text-center text-[11px]">
            {[
              { label: "Bookings", val: data.bookings.length },
              { label: "Passengers", val: data.savedPassengers.length },
              { label: "E-Pantry", val: data.foodOrders.length },
              { label: "Refunds", val: data.refunds.length },
            ].map((s) => (
              <div key={s.label} className="rounded-xl bg-white/15 py-1.5">
                <p className="font-mono text-[15px] font-extrabold leading-tight">{s.val}</p>
                <p className="text-white/85">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-3xl flex-1 px-0 sm:px-4 sm:py-5">
        {/* ==================== TAB: MY TRANSACTIONS ==================== */}
        {mainTab === "transactions" && section === "menu" && (
          <div className="overflow-hidden border-y border-border bg-card shadow-sm sm:rounded-2xl sm:border">
            {TXN_MENU_ITEMS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 px-4 py-4 text-left transition-colors hover:bg-secondary/40 active:bg-secondary/60 sm:px-5",
                    idx < TXN_MENU_ITEMS.length - 1 && "border-b border-border/70"
                  )}
                >
                  <div className="flex items-center gap-3.5">
                    <span className="grid size-8 shrink-0 place-items-center text-muted-foreground">
                      <Icon className="size-5" aria-hidden="true" strokeWidth={1.8} />
                    </span>
                    <span className="text-[14.5px] font-medium text-foreground">{item.label}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {typeof item.count === "number" && item.count > 0 && (
                      <span className="rounded-full bg-[#e8f1ff] px-2 py-0.5 font-mono text-[11px] font-bold text-[#114b9e] dark:bg-sky-500/20 dark:text-sky-200">
                        {item.count}
                      </span>
                    )}
                    <ChevronRight className="size-4.5 text-muted-foreground" aria-hidden="true" />
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* --- 1) Last Transaction --- */}
        {mainTab === "transactions" && section === "last" && (
          <div className="p-4 sm:p-0">
            {lastTxnBooking ? (
              <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-success/12 px-2.5 py-0.5 text-[11px] font-bold text-success">
                    Latest Booking
                  </span>
                  <span className="font-mono text-xs text-muted-foreground">
                    {lastTxnBooking.bookedAt}
                  </span>
                </div>
                <h2 className="mt-2 font-display text-lg font-bold">
                  {lastTxnBooking.trainNo} · {lastTxnBooking.trainName}
                </h2>
                <p className="text-[13px] text-muted-foreground">
                  {lastTxnBooking.boardingCode} → {lastTxnBooking.to} ·{" "}
                  {fmtDate(lastTxnBooking.journeyDate)} · {lastTxnBooking.travelClass} (
                  {lastTxnBooking.quota})
                </p>
                <div className="mt-3 grid gap-2 rounded-xl bg-secondary/35 p-3 font-mono text-[13px] sm:grid-cols-2">
                  <p>
                    PNR: <strong>{lastTxnBooking.pnr}</strong>
                  </p>
                  <p>
                    Total Paid: <strong>{fmtRupeesExact(lastTxnBooking.fare.grandTotal)}</strong>
                  </p>
                  <p>
                    Payment: <strong>{lastTxnBooking.paymentMode}</strong>
                  </p>
                  <p>
                    Ref: <strong>{lastTxnBooking.paymentRef}</strong>
                  </p>
                </div>
              </div>
            ) : (
              <EmptyState
                title="No recent transaction yet"
                subtitle="Book a demo train ticket from Trains & Fares to see your last transaction here."
                actionHref="/trains"
                actionLabel="Search & Book Train"
              />
            )}
          </div>
        )}

        {/* --- 2) My Bookings --- */}
        {mainTab === "transactions" && section === "bookings" && (
          <div className="space-y-3 p-4 sm:p-0">
            {data.bookings.length === 0 ? (
              <EmptyState
                title="No active bookings"
                subtitle="Your booked tickets (from the Book Ticket flow) appear here with Cancel, E-Pantry & TDR actions."
                actionHref="/trains"
                actionLabel="Book a Train"
              />
            ) : (
              data.bookings.map((b) => (
                <div
                  key={b.pnr}
                  className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border/60 pb-3">
                    <div>
                      <p className="font-mono text-xs font-bold text-[#114b9e] dark:text-sky-300">
                        PNR: {b.pnr}
                      </p>
                      <h3 className="font-display text-base font-bold">
                        {b.trainNo} · {b.trainName}
                      </h3>
                      <p className="text-[12px] text-muted-foreground">
                        {b.boardingName} ({b.boardingCode}) → {b.toName} ({b.to}) ·{" "}
                        {fmtDate(b.journeyDate)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-base font-bold">
                        {fmtRupeesExact(b.fare.grandTotal)}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {b.travelClass} · {b.quota} · {b.passengers.length} pax
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1.5">
                    {b.passengers.map((p, i) => (
                      <div
                        key={`${b.pnr}-p-${i}`}
                        className="flex items-center justify-between text-[12.5px]"
                      >
                        <span>
                          {i + 1}. {p.name}{" "}
                          <span className="text-muted-foreground">
                            ({p.age}/{p.gender[0]})
                          </span>
                        </span>
                        <span className="font-mono font-semibold text-success">
                          {p.status}{" "}
                          {p.coach !== "—" ? `· ${p.coach}/${p.berthNo} (${p.berthType})` : ""}
                        </span>
                      </div>
                    ))}
                  </div>

                  {b.insurancePolicyNo && (
                    <p className="mt-2.5 text-[11px] text-muted-foreground">
                      Demo Insurance Policy:{" "}
                      <strong className="font-mono">{b.insurancePolicyNo}</strong>
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap gap-2 border-t border-border/60 pt-3">
                    <button
                      type="button"
                      onClick={() =>
                        setFoodTarget({
                          pnr: b.pnr,
                          trainNo: b.trainNo,
                          stationName: b.toName,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#114b9e]/35 bg-[#e8f1ff]/60 px-3 py-1.5 text-[11.5px] font-semibold text-[#0f3f88] dark:border-sky-400/35 dark:bg-sky-500/15 dark:text-sky-200"
                    >
                      <UtensilsCrossed className="size-3.5" aria-hidden="true" />
                      Order E-Pantry
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTdrTarget({
                          pnr: b.pnr,
                          trainNo: b.trainNo,
                          refundEstimate: b.fare.ticketTotalWithGst,
                        });
                        setTdrReason(TDR_REASONS[0]);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-warning/40 bg-warning/10 px-3 py-1.5 text-[11.5px] font-semibold text-warning"
                    >
                      <FileText className="size-3.5" aria-hidden="true" />
                      File TDR
                    </button>
                    <button
                      type="button"
                      onClick={() => setCancelTarget(b)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-danger/35 bg-danger/10 px-3 py-1.5 text-[11.5px] font-semibold text-danger hover:bg-danger/15"
                    >
                      <CircleX className="size-3.5" aria-hidden="true" />
                      Cancel Ticket
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* --- 3) Booked Food History - E-pantry --- */}
        {mainTab === "transactions" && section === "food" && (
          <div className="space-y-3 p-4 sm:p-0">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() =>
                  setFoodTarget({
                    pnr: data.bookings[0]?.pnr ?? "DEMO0001",
                    trainNo: data.bookings[0]?.trainNo ?? "11061",
                    stationName: data.bookings[0]?.toName ?? "Jabalpur",
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-full bg-[#eb6645] px-4 py-2 text-[12.5px] font-semibold text-white hover:brightness-110"
              >
                <UtensilsCrossed className="size-4" aria-hidden="true" />
                Order E-Pantry Meal
              </button>
            </div>
            {data.foodOrders.length === 0 ? (
              <EmptyState
                title="No E-Pantry orders yet"
                subtitle="Order meals directly for your booked journey — Veg Thali, Biryani, Dosa, Chai & more."
              />
            ) : (
              data.foodOrders.map((o) => (
                <div key={o.id} className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{o.mealName}</p>
                      <p className="text-[12px] text-muted-foreground">
                        Train {o.trainNo} · PNR {o.pnr} · Station: {o.stationName}
                      </p>
                      <p className="text-[11px] text-muted-foreground">{o.orderedAt}</p>
                    </div>
                    <div className="text-right font-mono">
                      <p className="font-bold">{fmtRupeesExact(o.total)}</p>
                      <span className="rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-bold text-success">
                        {o.status}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* --- 4) Failed Transactions --- */}
        {mainTab === "transactions" && section === "failed" && (
          <div className="space-y-3 p-4 sm:p-0">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setData(addSampleFailedTxn());
                  toast.info("Simulated failed payment logged (refund queued).");
                }}
                className="rounded-full border border-border bg-card px-3.5 py-1.5 text-[12px] font-semibold hover:bg-secondary/60"
              >
                + Simulate Failed Payment
              </button>
            </div>
            {data.failedTxns.length === 0 ? (
              <EmptyState
                title="No failed transactions"
                subtitle="Any timed-out or failed UPI/card payments will appear here with automatic refund tracking."
              />
            ) : (
              data.failedTxns.map((f) => (
                <div
                  key={f.id}
                  className="rounded-2xl border border-danger/30 bg-card p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-xs font-bold text-danger">{f.id}</p>
                      <p className="font-semibold">
                        Train {f.trainNo} · {f.route}
                      </p>
                      <p className="mt-1 text-[12px] text-muted-foreground">{f.reason}</p>
                      <p className="text-[11px] text-muted-foreground">{f.at}</p>
                    </div>
                    <p className="font-mono font-bold text-danger">{fmtRupeesExact(f.amount)}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* --- 5) Cancelled Tickets --- */}
        {mainTab === "transactions" && section === "cancelled" && (
          <div className="space-y-3 p-4 sm:p-0">
            {data.cancelled.length === 0 ? (
              <EmptyState
                title="No cancelled tickets"
                subtitle="When you cancel a ticket from My Bookings, the deduction and net refund show up here."
              />
            ) : (
              data.cancelled.map((c) => (
                <div key={`${c.pnr}-${c.cancelledAt}`} className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-xs font-bold text-warning">PNR: {c.pnr}</p>
                      <p className="font-semibold">
                        {c.trainNo} · {c.trainName}
                      </p>
                      <p className="text-[12px] text-muted-foreground">
                        {c.route} · {fmtDate(c.journeyDate)} · {c.travelClass} · {c.passengersCount}{" "}
                        pax
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Cancelled: {c.cancelledAt}
                      </p>
                    </div>
                    <div className="text-right font-mono text-[12px]">
                      <p className="text-muted-foreground">Paid: {fmtRupeesExact(c.farePaid)}</p>
                      <p className="text-danger">Fee: -{fmtRupeesExact(c.cancellationCharge)}</p>
                      <p className="font-bold text-success">
                        Refund: {fmtRupeesExact(c.refundAmount)}
                      </p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* --- 6) TDR History --- */}
        {mainTab === "transactions" && section === "tdr" && (
          <div className="space-y-3 p-4 sm:p-0">
            {data.tdrs.length === 0 ? (
              <EmptyState
                title="No TDR requests filed"
                subtitle="Open My Bookings and click 'File TDR' on any journey to claim refund for late/cancelled trains."
              />
            ) : (
              data.tdrs.map((t) => (
                <div key={t.id} className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-xs font-bold text-primary">
                        {t.id} · PNR {t.pnr}
                      </p>
                      <p className="mt-1 text-[13px] font-medium">{t.reason}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        Train {t.trainNo} · Filed {t.filedAt}
                      </p>
                    </div>
                    <div className="text-right font-mono">
                      <p className="font-bold">{fmtRupeesExact(t.refundEstimate)}</p>
                      <span className="rounded-full bg-warning/15 px-2 py-0.5 text-[10px] font-bold text-warning">
                        {t.status}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* --- 7) Ticket Refund History --- */}
        {mainTab === "transactions" && section === "refunds" && (
          <div className="space-y-3 p-4 sm:p-0">
            {data.refunds.length === 0 ? (
              <EmptyState
                title="No refunds yet"
                subtitle="Refunds from cancelled tickets, TDR filings, or failed transactions are tracked here."
              />
            ) : (
              data.refunds.map((r) => (
                <div key={r.id} className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-xs font-bold text-success">Ref: {r.refId}</p>
                      <p className="font-semibold">
                        {r.type} Refund · PNR {r.pnr}
                      </p>
                      <p className="text-[11.5px] text-muted-foreground">
                        Mode: {r.mode} · {r.date}
                      </p>
                    </div>
                    <div className="text-right font-mono">
                      <p className="text-[15px] font-bold text-success">
                        +{fmtRupeesExact(r.amount)}
                      </p>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-bold",
                          r.status === "Processed"
                            ? "bg-success/15 text-success"
                            : "bg-warning/15 text-warning"
                        )}
                      >
                        {r.status}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* ==================== TAB: MASTER PASSENGERS ==================== */}
        {mainTab === "passengers" && (
          <div className="space-y-4 p-4 sm:p-0">
            <form
              onSubmit={handleAddPassenger}
              className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5"
            >
              <h2 className="flex items-center gap-2 text-[15px] font-semibold">
                <UserPlus className="size-4 text-primary" aria-hidden="true" />
                Add Saved Passenger (syncs with Book Ticket)
              </h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="Full Name"
                  value={newPax.name}
                  onChange={(e) => setNewPax((p) => ({ ...p, name: e.target.value }))}
                  className="h-10 rounded-xl border border-input bg-background px-3 text-[13px]"
                />
                <input
                  type="number"
                  placeholder="Age (1–120)"
                  min={1}
                  max={120}
                  value={newPax.age}
                  onChange={(e) => setNewPax((p) => ({ ...p, age: e.target.value }))}
                  className="h-10 rounded-xl border border-input bg-background px-3 font-mono text-[13px]"
                />
                <select
                  value={newPax.gender}
                  onChange={(e) => setNewPax((p) => ({ ...p, gender: e.target.value as Gender }))}
                  className="h-10 rounded-xl border border-input bg-background px-3 text-[13px]"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Transgender">Other</option>
                </select>
                <select
                  value={newPax.berthPreference}
                  onChange={(e) =>
                    setNewPax((p) => ({
                      ...p,
                      berthPreference: e.target.value as BerthPreference,
                    }))
                  }
                  className="h-10 rounded-xl border border-input bg-background px-3 text-[13px]"
                >
                  <option value="LB">Lower Berth (LB)</option>
                  <option value="MB">Middle Berth (MB)</option>
                  <option value="UB">Upper Berth (UB)</option>
                  <option value="SL">Side Lower (SL)</option>
                  <option value="SU">Side Upper (SU)</option>
                  <option value="NO_PREF">No Preference</option>
                </select>
                <select
                  value={newPax.idType}
                  onChange={(e) =>
                    setNewPax((p) => ({
                      ...p,
                      idType: e.target.value as SavedPassenger["idType"],
                    }))
                  }
                  className="h-10 rounded-xl border border-input bg-background px-3 text-[13px]"
                >
                  <option value="Aadhaar">Aadhaar</option>
                  <option value="PAN">PAN Card</option>
                  <option value="Voter ID">Voter ID</option>
                  <option value="Passport">Passport</option>
                  <option value="Driving License">Driving License</option>
                </select>
                <input
                  type="text"
                  maxLength={4}
                  placeholder="Last 4 digits of ID"
                  value={newPax.idLast4}
                  onChange={(e) =>
                    setNewPax((p) => ({
                      ...p,
                      idLast4: e.target.value.replace(/\D/g, "").slice(0, 4),
                    }))
                  }
                  className="h-10 rounded-xl border border-input bg-background px-3 font-mono text-[13px]"
                />
              </div>
              <button
                type="submit"
                className="mt-3 h-10 rounded-xl bg-[#eb6645] px-5 text-[13px] font-bold text-white hover:brightness-110"
              >
                + Save Passenger
              </button>
            </form>

            <div className="space-y-2.5">
              {data.savedPassengers.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3.5 shadow-sm"
                >
                  <div>
                    <p className="font-semibold text-[14px]">
                      {p.name}{" "}
                      <span className="font-normal text-muted-foreground">
                        ({p.age} yrs · {p.gender})
                      </span>
                    </p>
                    <p className="text-[11.5px] text-muted-foreground">
                      Pref: <strong>{p.berthPreference}</strong> · {p.idType} ••••{p.idLast4}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeletePassenger(p.id)}
                    aria-label={`Delete ${p.name}`}
                    className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-danger/10 hover:text-danger"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================== TAB: ACCOUNT ==================== */}
        {mainTab === "account" && (
          <div className="space-y-3 p-4 sm:p-0">
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <h2 className="text-[15px] font-semibold">Profile Details</h2>
              {user ? (
                <dl className="mt-3 space-y-2 text-[13.5px]">
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">Full Name</dt>
                    <dd className="font-semibold">{user.name}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">Email</dt>
                    <dd className="font-mono">{user.email}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">Mobile</dt>
                    <dd className="font-mono">{user.mobile}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">Demo eWallet Balance</dt>
                    <dd className="font-mono font-bold text-success">
                      {fmtRupeesExact(data.walletBalance)}
                    </dd>
                  </div>
                </dl>
              ) : (
                <div className="mt-3 space-y-3 text-[13px] text-muted-foreground">
                  <p>Sign in karke apna name, email &amp; mobile profile ke saath link karein.</p>
                  <div className="flex gap-2">
                    <Link
                      href="/login"
                      className="rounded-xl bg-[#eb6645] px-4 py-2 text-[13px] font-bold text-white"
                    >
                      Login
                    </Link>
                    <Link
                      href="/signup"
                      className="rounded-xl border border-border bg-card px-4 py-2 text-[13px] font-semibold text-foreground"
                    >
                      Create Account
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {user && (
              <button
                type="button"
                onClick={async () => {
                  await logout.mutateAsync();
                  toast.success("Logged out.");
                  router.push("/");
                }}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-danger/35 bg-danger/10 text-[13.5px] font-semibold text-danger hover:bg-danger/15"
              >
                <LogOut className="size-4" aria-hidden="true" />
                Log Out
              </button>
            )}
          </div>
        )}
      </main>

      {/* Confirm Cancel Ticket Modal */}
      {cancelTarget && (() => {
        const isAC = ["3E", "3A", "2A", "1A", "CC", "EC"].includes(cancelTarget.travelClass);
        const perPaxFee = isAC ? 180 : 60;
        const maxDeduct = Math.max(0, cancelTarget.fare.ticketTotalWithGst);
        const estCharge = Math.min(
          maxDeduct,
          perPaxFee * Math.max(1, cancelTarget.fare.payingPassengers)
        );
        const estRefund = Math.max(
          0,
          Math.round((cancelTarget.fare.ticketTotalWithGst - estCharge) * 100) / 100
        );
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm ticket cancellation"
            className="fixed inset-0 z-50 flex items-end justify-center bg-ink/55 p-3 backdrop-blur-[2px] sm:items-center"
          >
            <div className="w-full max-w-md rounded-2xl border border-danger/30 bg-card p-5 shadow-lift">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-danger/12 text-danger">
                    <AlertTriangle className="size-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-display text-base font-bold text-foreground">
                      Confirm Ticket Cancellation
                    </h3>
                    <p className="font-mono text-[11.5px] text-muted-foreground">
                      PNR: {cancelTarget.pnr}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCancelTarget(null)}
                  aria-label="Close confirmation"
                  className="grid size-8 place-items-center rounded-full hover:bg-secondary"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-3.5 rounded-xl border border-border bg-secondary/25 p-3 text-[12.5px]">
                <p className="font-semibold text-foreground">
                  {cancelTarget.trainNo} · {cancelTarget.trainName}
                </p>
                <p className="text-muted-foreground">
                  {cancelTarget.boardingCode} → {cancelTarget.to} · {fmtDate(cancelTarget.journeyDate)} ·{" "}
                  {cancelTarget.travelClass} · {cancelTarget.passengers.length} pax
                </p>
                <dl className="mt-3 space-y-1.5 border-t border-border/60 pt-2.5 font-mono text-[12.5px]">
                  <div className="flex justify-between">
                    <dt className="font-sans text-muted-foreground">Total Paid</dt>
                    <dd>{fmtRupeesExact(cancelTarget.fare.grandTotal)}</dd>
                  </div>
                  <div className="flex justify-between text-danger">
                    <dt className="font-sans">Cancellation Fee ({isAC ? "AC" : "Non-AC"})</dt>
                    <dd>-{fmtRupeesExact(estCharge)}</dd>
                  </div>
                  <div className="flex justify-between border-t border-border/60 pt-1.5 text-[13.5px] font-bold text-success">
                    <dt className="font-sans">Estimated Refund</dt>
                    <dd>{fmtRupeesExact(estRefund)}</dd>
                  </div>
                </dl>
              </div>

              <p className="mt-2.5 text-[11.5px] text-muted-foreground">
                Kya aap pakka is ticket ko cancel karna chahte hain? Refund aapke Demo eWallet aur Ticket Refund History mein credit hoga.
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setCancelTarget(null)}
                  className="h-10 rounded-xl border border-border bg-card text-[13px] font-semibold text-foreground hover:bg-secondary/60"
                >
                  Keep Ticket
                </button>
                <button
                  type="button"
                  onClick={handleConfirmCancel}
                  className="h-10 rounded-xl bg-danger text-[13px] font-bold text-white hover:brightness-110"
                >
                  Confirm Cancel
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* E-Pantry Modal */}
      {foodTarget && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-3 sm:items-center">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-lift">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold">Order Food · E-Pantry (Demo)</h3>
              <button
                type="button"
                onClick={() => setFoodTarget(null)}
                className="grid size-8 place-items-center rounded-full hover:bg-secondary"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-1 text-[12px] text-muted-foreground">
              Train {foodTarget.trainNo} · PNR {foodTarget.pnr} · Delivery at{" "}
              {foodTarget.stationName}
            </p>
            <div className="scroll-thin mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
              {EPANTRY_MENU.map((m) => (
                <button
                  key={m.name}
                  type="button"
                  onClick={() => handleOrderMeal(m.name, m.price)}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-border bg-secondary/25 px-3 py-2.5 text-left hover:border-[#eb6645]"
                >
                  <div>
                    <p className="text-[13px] font-semibold">{m.name}</p>
                    <p className="text-[11px] text-muted-foreground">{m.desc}</p>
                  </div>
                  <span className="font-mono text-[13px] font-bold">₹{m.price}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TDR Modal */}
      {tdrTarget && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-3 sm:items-center">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-lift">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold">File TDR (Demo)</h3>
              <button
                type="button"
                onClick={() => setTdrTarget(null)}
                className="grid size-8 place-items-center rounded-full hover:bg-secondary"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-1 text-[12px] text-muted-foreground">
              PNR {tdrTarget.pnr} · Estimated claim: {fmtRupeesExact(tdrTarget.refundEstimate)}
            </p>
            <label className="mt-3 block text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">
              Select Reason
            </label>
            <select
              value={tdrReason}
              onChange={(e) => setTdrReason(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-input bg-background px-3 text-[12.5px]"
            >
              {TDR_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleSubmitTdr}
              className="mt-4 h-10 w-full rounded-xl bg-[#eb6645] text-[13px] font-bold text-white hover:brightness-110"
            >
              Submit TDR Request
            </button>
          </div>
        </div>
      )}

      {/* Fixed Bottom Navigation Bar (mirrors uploaded IRCTC screenshot) */}
      <nav
        aria-label="Profile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur-lg"
      >
        <div className="mx-auto grid max-w-3xl grid-cols-5">
          <Link
            href="/"
            className="flex flex-col items-center gap-0.5 py-2.5 text-[10.5px] font-medium text-muted-foreground hover:text-foreground"
          >
            <Home className="size-5" aria-hidden="true" />
            Home
          </Link>
          <button
            type="button"
            onClick={() => setMainTab("account")}
            className={cn(
              "flex flex-col items-center gap-0.5 py-2.5 text-[10.5px] font-medium",
              mainTab === "account" ? "text-[#d85046]" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <UserRound className="size-5" aria-hidden="true" />
            Account
          </button>
          <Link
            href="/trains"
            className="flex flex-col items-center gap-0.5 py-2.5 text-[10.5px] font-medium text-muted-foreground hover:text-foreground"
          >
            <TrainFront className="size-5" aria-hidden="true" />
            Trains
          </Link>
          <button
            type="button"
            onClick={() => {
              setMainTab("transactions");
              setSection("menu");
            }}
            className={cn(
              "flex flex-col items-center gap-0.5 py-2.5 text-[10.5px] font-semibold",
              mainTab === "transactions"
                ? "text-[#d85046]"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <ReceiptIndianRupee className="size-5" aria-hidden="true" />
            Transactions
          </button>
          <button
            type="button"
            onClick={() => setMainTab("passengers")}
            className={cn(
              "flex flex-col items-center gap-0.5 py-2.5 text-[10.5px] font-medium",
              mainTab === "passengers"
                ? "text-[#d85046]"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {mainTab === "passengers" ? (
              <Users className="size-5" aria-hidden="true" />
            ) : (
              <MoreHorizontal className="size-5" aria-hidden="true" />
            )}
            Passengers
          </button>
        </div>
      </nav>
    </div>
  );
}

function EmptyState({
  title,
  subtitle,
  actionHref,
  actionLabel,
}: {
  title: string;
  subtitle: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
      <p className="font-display text-base font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-[12.5px] text-muted-foreground">{subtitle}</p>
      {actionHref && actionLabel && (
        <Link
          href={actionHref}
          className="mt-4 inline-flex rounded-full bg-[#eb6645] px-4 py-2 text-[12.5px] font-bold text-white"
        >
          {actionLabel}
        </Link>
      )}
    </div>
  );
}
