"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  BookmarkCheck,
  ChevronRight,
  CircleX,
  ExternalLink,
  FileText,
  IndianRupee,
  LogOut,
  Plus,
  Printer,
  ReceiptText,
  RotateCcw,
  ShieldCheck,
  Ticket,
  TrainFront,
  Trash2,
  UserPlus,
  UserRound,
  Users,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { useAuth } from "@/features/auth/use-auth";
import { useAuthModal } from "@/features/auth/auth-modal-provider";
import { fmtDate, getInitials } from "@/lib/format";
import { fmtRupeesExact, type BerthPreference, type Gender } from "@/lib/booking";
import { cn } from "@/lib/utils";

interface TripPassenger {
  name: string;
  age: number;
  gender: string;
  berthPreference: string;
  fareType: string;
}

interface SavedTrip {
  id: string;
  trainNo: string;
  trainName: string;
  fromCode: string;
  fromName: string;
  boardingCode: string;
  boardingName: string;
  toCode: string;
  toName: string;
  journeyDate: string;
  departTime: string;
  arriveTime: string;
  travelClass: string;
  quota: string;
  isSplit: boolean;
  splitSummary: string | null;
  passengers: TripPassenger[];
  contactMobile: string;
  estimatedTotal: number;
  gstTotal: number;
  status: string;
  createdAt: string;
}

interface TransactionItem {
  id: string;
  tripId: string | null;
  type: "FAILED_PAYMENT" | "FOOD_ORDER" | "TDR" | "REFUND" | "BOOKING_PAYMENT";
  refNo: string;
  title: string;
  subtitle: string;
  amount: number;
  status: string;
  meta: Record<string, unknown>;
  createdAt: string;
}

interface MasterPassenger {
  id: string;
  name: string;
  age: number;
  gender: Gender;
  berthPreference: BerthPreference;
  idType: "Aadhaar" | "PAN" | "Voter ID" | "Passport" | "Driving License";
  idLast4: string;
}

type DashboardTab = "transactions" | "passengers" | "account";
type TxnSection =
  | "last"
  | "bookings"
  | "food"
  | "failed"
  | "cancelled"
  | "tdr"
  | "refund";

const EPANTRY_MENU = [
  { id: "thali", name: "Veg Deluxe Thali", price: 180, tag: "Veg" },
  { id: "paneer", name: "Paneer Masala + 3 Roti + Rice", price: 210, tag: "Veg" },
  { id: "dosa", name: "Masala Dosa with Chutney", price: 95, tag: "South Indian" },
  { id: "biryani", name: "Veg Dum Biryani + Raita", price: 165, tag: "Veg" },
  { id: "chai", name: "Masala Chai + 2 Samosa", price: 50, tag: "Snacks" },
  { id: "water", name: "Rail Neer Water Bottle (1L)", price: 20, tag: "Beverage" },
];

const TDR_REASONS = [
  "Train delayed by more than 3 hours and passenger did not travel",
  "AC not working in booked coach",
  "Train cancelled / diverted",
  "Ticket confirmed but passenger could not travel due to emergency",
  "Travelled in lower class than booked",
  "Difference of fare in case proper coach not attached",
];

const CANCEL_REASONS = [
  "Change of travel plan",
  "Booked wrong date / train",
  "Waitlist / alternate train booked",
  "Personal emergency",
];

function computeCancellationEstimate(trip: SavedTrip): { charge: number; refund: number } {
  const slab =
    trip.travelClass === "1A"
      ? 240
      : trip.travelClass === "2A"
        ? 200
        : trip.travelClass === "3A" ||
            trip.travelClass === "3E" ||
            trip.travelClass === "CC" ||
            trip.travelClass === "EC"
          ? 180
          : trip.travelClass === "SL"
            ? 120
            : 60;
  const paxCount = Math.max(1, trip.passengers.length);
  const charge = Math.min(Math.round(trip.estimatedTotal), slab * paxCount);
  const refund = Math.max(0, Math.round((trip.estimatedTotal - charge) * 100) / 100);
  return { charge, refund };
}

function statusBadge(status: string): { label: string; className: string } {
  switch (status) {
    case "DEMO_BOOKED":
      return {
        label: "Demo Ticket (Sample Only)",
        className: "bg-warning/15 text-warning border border-warning/30",
      };
    case "DEMO_CANCELLED":
      return {
        label: "Cancelled (Demo)",
        className: "bg-danger/12 text-danger border border-danger/30",
      };
    case "SUCCESS_DEMO":
      return {
        label: "Success (Demo)",
        className: "bg-success/12 text-success border border-success/30",
      };
    case "FAILED_DEMO":
      return {
        label: "Failed (Demo)",
        className: "bg-danger/12 text-danger border border-danger/30",
      };
    case "PROCESSED_DEMO":
      return {
        label: "Refund Processed (Demo)",
        className: "bg-success/12 text-success border border-success/30",
      };
    case "UNDER_REVIEW_DEMO":
      return {
        label: "Under Review (Demo)",
        className: "bg-warning/15 text-warning border border-warning/30",
      };
    case "REDIRECTED_TO_IRCTC":
      return {
        label: "Sent to IRCTC",
        className: "bg-secondary text-secondary-foreground border border-border",
      };
    default:
      return {
        label: "Planned",
        className: "bg-secondary text-secondary-foreground border border-border",
      };
  }
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, loading: authLoading, logout } = useAuth();
  const { openAuthModal } = useAuthModal();
  const [tab, setTab] = useState<DashboardTab>("transactions");
  const [activeSection, setActiveSection] = useState<TxnSection>("bookings");
  const [mobileSectionOpen, setMobileSectionOpen] = useState(false);

  const [trips, setTrips] = useState<SavedTrip[]>([]);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [passengers, setPassengers] = useState<MasterPassenger[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Modals
  const [cancelTarget, setCancelTarget] = useState<SavedTrip | null>(null);
  const [cancelReason, setCancelReason] = useState(CANCEL_REASONS[0]);
  const [cancelling, setCancelling] = useState(false);

  const [deleteTripTarget, setDeleteTripTarget] = useState<SavedTrip | null>(null);

  const [foodModalOpen, setFoodModalOpen] = useState(false);
  const [foodTripId, setFoodTripId] = useState<string>("");
  const [foodCart, setFoodCart] = useState<Record<string, number>>({});
  const [orderingFood, setOrderingFood] = useState(false);

  const [tdrModalOpen, setTdrModalOpen] = useState(false);
  const [tdrTripId, setTdrTripId] = useState<string>("");
  const [tdrReason, setTdrReason] = useState(TDR_REASONS[0]);
  const [tdrNote, setTdrNote] = useState("");
  const [filingTdr, setFilingTdr] = useState(false);

  const [newPax, setNewPax] = useState({
    name: "",
    age: "",
    gender: "Male" as Gender,
    berthPreference: "LB" as BerthPreference,
    idType: "Aadhaar" as MasterPassenger["idType"],
    idLast4: "",
  });
  const [addingPax, setAddingPax] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setLoadingData(true);
      Promise.all([
        fetch("/api/trips", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
        fetch("/api/transactions", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
        fetch("/api/passengers", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      ])
        .then(([tripsJson, txnsJson, paxJson]) => {
          if (cancelled) return;
          if (tripsJson?.trips) setTrips(tripsJson.trips);
          if (txnsJson?.transactions) setTransactions(txnsJson.transactions);
          if (paxJson?.passengers) setPassengers(paxJson.passengers);
        })
        .finally(() => {
          if (!cancelled) setLoadingData(false);
        });
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [user]);

  const activeBookings = useMemo(
    () => trips.filter((t) => t.status !== "DEMO_CANCELLED"),
    [trips]
  );
  const cancelledTickets = useMemo(
    () => trips.filter((t) => t.status === "DEMO_CANCELLED"),
    [trips]
  );
  const foodOrders = useMemo(
    () => transactions.filter((t) => t.type === "FOOD_ORDER"),
    [transactions]
  );
  const failedTxns = useMemo(
    () => transactions.filter((t) => t.type === "FAILED_PAYMENT"),
    [transactions]
  );
  const tdrRecords = useMemo(
    () => transactions.filter((t) => t.type === "TDR"),
    [transactions]
  );
  const refundRecords = useMemo(
    () => transactions.filter((t) => t.type === "REFUND"),
    [transactions]
  );
  const lastTransaction = transactions[0] ?? null;

  const foodSubtotal = useMemo(() => {
    return EPANTRY_MENU.reduce((sum, item) => sum + item.price * (foodCart[item.id] ?? 0), 0);
  }, [foodCart]);
  const foodGst = useMemo(() => Math.round(foodSubtotal * 0.05 * 100) / 100, [foodSubtotal]);
  const foodTotal = useMemo(
    () => Math.round((foodSubtotal + foodGst) * 100) / 100,
    [foodSubtotal, foodGst]
  );

  const MENU_ITEMS: {
    id: TxnSection;
    label: string;
    count?: number;
    icon: typeof ReceiptText;
  }[] = [
    { id: "last", label: "Last Transaction", count: lastTransaction ? 1 : 0, icon: ReceiptText },
    { id: "bookings", label: "My Bookings", count: activeBookings.length, icon: Ticket },
    {
      id: "food",
      label: "Booked Food History - E-pantry",
      count: foodOrders.length,
      icon: UtensilsCrossed,
    },
    { id: "failed", label: "Failed Transactions", count: failedTxns.length, icon: CircleX },
    { id: "cancelled", label: "Cancelled Tickets", count: cancelledTickets.length, icon: Ban },
    { id: "tdr", label: "TDR History", count: tdrRecords.length, icon: FileText },
    {
      id: "refund",
      label: "Ticket Refund History",
      count: refundRecords.length,
      icon: RotateCcw,
    },
  ];

  const openSection = (section: TxnSection) => {
    setActiveSection(section);
    setMobileSectionOpen(true);
  };

  const handleConfirmCancelTicket = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const res = await fetch("/api/trips", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: cancelTarget.id,
          status: "DEMO_CANCELLED",
          cancelReason,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json?.error ?? "Could not cancel ticket.");
        return;
      }
      setTrips((prev) =>
        prev.map((t) => (t.id === cancelTarget.id ? { ...t, status: "DEMO_CANCELLED" } : t))
      );
      if (json?.refundTransaction) {
        setTransactions((prev) => [json.refundTransaction, ...prev]);
      }
      setCancelTarget(null);
      setActiveSection("cancelled");
      setMobileSectionOpen(true);
      toast.success("Demo ticket cancelled & refund logged in Ticket Refund History.");
    } catch {
      toast.error("Network error while cancelling ticket.");
    } finally {
      setCancelling(false);
    }
  };

  const handleConfirmDeleteTrip = async () => {
    if (!deleteTripTarget) return;
    const id = deleteTripTarget.id;
    try {
      const res = await fetch(`/api/trips?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setTrips((prev) => prev.filter((t) => t.id !== id));
        setDeleteTripTarget(null);
        toast.success("Record removed.");
      } else {
        toast.error("Could not remove record.");
      }
    } catch {
      toast.error("Network error.");
    }
  };

  const handleDeleteTxn = async (id: string) => {
    try {
      const res = await fetch(`/api/transactions?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setTransactions((prev) => prev.filter((t) => t.id !== id));
        toast.success("Transaction record deleted.");
      } else {
        toast.error("Could not delete record.");
      }
    } catch {
      toast.error("Network error.");
    }
  };

  const handlePlaceFoodOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = EPANTRY_MENU.filter((m) => (foodCart[m.id] ?? 0) > 0);
    if (chosen.length === 0) {
      toast.error("Select at least 1 meal item.");
      return;
    }
    const trip = trips.find((t) => t.id === foodTripId) ?? activeBookings[0] ?? null;
    const itemSummary = chosen.map((m) => `${m.name} ×${foodCart[m.id]}`).join(", ");
    setOrderingFood(true);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tripId: trip?.id ?? null,
          type: "FOOD_ORDER",
          title: trip
            ? `E-pantry · ${trip.trainNo} ${trip.trainName}`
            : "E-pantry Demo Food Order",
          subtitle: `${itemSummary}${trip ? ` · ${trip.boardingCode}→${trip.toCode}` : ""} (incl. 5% GST)`,
          amount: foodTotal,
          status: "SUCCESS_DEMO",
          meta: {
            items: chosen.map((m) => ({ name: m.name, qty: foodCart[m.id], price: m.price })),
            gst: foodGst,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json?.error ?? "Could not place food order.");
        return;
      }
      setTransactions((prev) => [json.transaction, ...prev]);
      setFoodCart({});
      setFoodModalOpen(false);
      setActiveSection("food");
      setMobileSectionOpen(true);
      toast.success("Demo E-pantry food order saved!");
    } catch {
      toast.error("Network error.");
    } finally {
      setOrderingFood(false);
    }
  };

  const handleFileTdr = async (e: React.FormEvent) => {
    e.preventDefault();
    const trip = trips.find((t) => t.id === tdrTripId) ?? activeBookings[0] ?? trips[0] ?? null;
    if (!trip) {
      toast.error("Please book a demo ticket first to file a TDR.");
      return;
    }
    setFilingTdr(true);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tripId: trip.id,
          type: "TDR",
          title: `TDR · ${trip.trainNo} ${trip.trainName} (${trip.travelClass})`,
          subtitle: `${tdrReason}${tdrNote.trim() ? ` — ${tdrNote.trim()}` : ""}`,
          amount: trip.estimatedTotal,
          status: "UNDER_REVIEW_DEMO",
          meta: { reason: tdrReason, route: `${trip.boardingCode} → ${trip.toCode}` },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json?.error ?? "Could not file TDR.");
        return;
      }
      const next: TransactionItem[] = [json.transaction];
      if (json.refundTransaction) next.unshift(json.refundTransaction);
      setTransactions((prev) => [...next, ...prev]);
      setTdrNote("");
      setTdrModalOpen(false);
      setActiveSection("tdr");
      setMobileSectionOpen(true);
      toast.success("Demo TDR filed! Refund claim added to Ticket Refund History.");
    } catch {
      toast.error("Network error.");
    } finally {
      setFilingTdr(false);
    }
  };

  const handleRecordSampleFailedTxn = async () => {
    try {
      const trip = activeBookings[0] ?? null;
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "FAILED_PAYMENT",
          title: trip ? `${trip.trainNo} · ${trip.trainName}` : "Demo UPI QR Payment Attempt",
          subtitle: "Bank gateway timeout / payment not confirmed (Demo sample entry)",
          amount: trip?.estimatedTotal ?? 350,
          status: "FAILED_DEMO",
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setTransactions((prev) => [json.transaction, ...prev]);
        toast.info("Demo failed transaction recorded.");
      }
    } catch {
      toast.error("Network error.");
    }
  };

  const handleAddPassenger = async (e: React.FormEvent) => {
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
    setAddingPax(true);
    try {
      const res = await fetch("/api/passengers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newPax.name.trim(),
          age: ageNum,
          gender: newPax.gender,
          berthPreference: newPax.berthPreference,
          idType: newPax.idType,
          idLast4: newPax.idLast4.replace(/\D/g, "").slice(0, 4),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json?.error ?? "Could not save passenger.");
        return;
      }
      setPassengers((prev) => [json.passenger, ...prev]);
      setNewPax({
        name: "",
        age: "",
        gender: "Male",
        berthPreference: "LB",
        idType: "Aadhaar",
        idLast4: "",
      });
      toast.success("Passenger saved to your account!");
    } catch {
      toast.error("Network error while saving passenger.");
    } finally {
      setAddingPax(false);
    }
  };

  const handleDeletePassenger = async (id: string) => {
    try {
      const res = await fetch(`/api/passengers?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setPassengers((prev) => prev.filter((p) => p.id !== id));
        toast.success("Passenger removed.");
      } else {
        toast.error("Could not delete passenger.");
      }
    } catch {
      toast.error("Network error.");
    }
  };

  const renderTransactionCard = (item: TransactionItem) => {
    const badge = statusBadge(item.status);
    return (
      <article
        key={item.id}
        className="print-only-card rounded-2xl border border-border bg-card p-4 shadow-sm"
      >
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-secondary px-2 py-0.5 font-mono text-[11px] font-bold text-foreground">
                {item.refNo}
              </span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10.5px] font-semibold",
                  badge.className
                )}
              >
                {badge.label}
              </span>
            </div>
            <h3 className="mt-1.5 text-[14.5px] font-bold text-foreground">{item.title}</h3>
            {item.subtitle && (
              <p className="mt-0.5 text-[12.5px] text-muted-foreground">{item.subtitle}</p>
            )}
            <p className="mt-1 font-mono text-[11px] text-muted-foreground">
              {new Date(item.createdAt).toLocaleString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          </div>
          <div className="text-right font-mono">
            <p className="inline-flex items-center text-base font-extrabold text-foreground">
              <IndianRupee className="size-3.5" aria-hidden="true" />
              {item.amount.toFixed(2)}
            </p>
            <div className="no-print mt-2 flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-2 text-[11px] font-semibold hover:bg-secondary/60"
              >
                <Printer className="size-3" aria-hidden="true" />
                PDF
              </button>
              <button
                type="button"
                onClick={() => handleDeleteTxn(item.id)}
                aria-label="Delete record"
                className="inline-flex h-8 items-center justify-center rounded-lg border border-danger/30 px-2 text-danger hover:bg-danger/10"
              >
                <Trash2 className="size-3" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  };

  const renderSectionContent = () => {
    if (loadingData) {
      return <div className="shimmer h-40 rounded-2xl border border-border bg-card" />;
    }

    switch (activeSection) {
      case "last":
        return (
          <div className="space-y-3">
            <h2 className="font-display text-lg font-bold">Last Transaction</h2>
            {!lastTransaction ? (
              <div className="rounded-2xl border border-dashed border-border bg-card p-6 text-center text-[13px] text-muted-foreground">
                No transactions yet. Book a demo ticket via PhonePe QR or order demo E-pantry food
                to see your latest transaction here.
              </div>
            ) : (
              renderTransactionCard(lastTransaction)
            )}
          </div>
        );

      case "bookings":
        return (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold">
                My Bookings ({activeBookings.length})
              </h2>
              <Link
                href="/trains"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#114b9e] px-3.5 text-[12px] font-bold text-white dark:bg-sky-600"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                Book New Ticket
              </Link>
            </div>

            {activeBookings.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
                <BookmarkCheck
                  className="mx-auto size-9 text-muted-foreground/50"
                  aria-hidden="true"
                />
                <h3 className="mt-2 font-display text-base font-semibold">No active bookings</h3>
                <p className="mx-auto mt-1 max-w-sm text-[13px] text-muted-foreground">
                  Search a train, pick Direct or Split-Ticket, pay via PhonePe QR (Demo), and your
                  sample ticket will appear here.
                </p>
              </div>
            ) : (
              activeBookings.map((trip) => {
                const badge = statusBadge(trip.status);
                return (
                  <article
                    key={trip.id}
                    className="print-only-card rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/60 pb-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-[#dceaff] px-2 py-0.5 font-mono text-xs font-bold text-[#114b9e] dark:bg-sky-500/20 dark:text-sky-200">
                            {trip.trainNo}
                          </span>
                          <h3 className="font-display text-base font-bold">{trip.trainName}</h3>
                          {trip.isSplit && (
                            <span className="rounded-full border border-success/35 bg-success/10 px-2 py-0.5 text-[10.5px] font-bold text-success">
                              Split (2 legs)
                            </span>
                          )}
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[10.5px] font-semibold",
                              badge.className
                            )}
                          >
                            {badge.label}
                          </span>
                        </div>
                        <p className="mt-1 text-[12.5px] text-muted-foreground">
                          {trip.boardingName} ({trip.boardingCode}) {trip.departTime} →{" "}
                          {trip.toName} ({trip.toCode}) {trip.arriveTime} ·{" "}
                          {fmtDate(trip.journeyDate)} · {trip.travelClass} ({trip.quota})
                        </p>
                        {trip.splitSummary && (
                          <p className="mt-1 text-[12px] font-medium text-success">
                            {trip.splitSummary}
                          </p>
                        )}
                      </div>
                      <div className="text-right font-mono">
                        <p className="text-base font-extrabold">
                          {fmtRupeesExact(trip.estimatedTotal)}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          incl. GST ({fmtRupeesExact(trip.gstTotal)})
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {trip.passengers.map((p, i) => (
                        <span
                          key={`${trip.id}-p-${i}`}
                          className="rounded-lg border border-border/70 bg-secondary/30 px-2.5 py-1 text-[12px]"
                        >
                          {p.name} ({p.age}/{p.gender[0]}) ·{" "}
                          <span className="font-mono font-semibold">{p.berthPreference}</span>
                        </span>
                      ))}
                    </div>

                    <div className="no-print mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="inline-flex h-8 items-center gap-1 rounded-xl border border-border bg-card px-3 text-[11.5px] font-semibold hover:bg-secondary/60"
                        >
                          <Printer className="size-3.5" aria-hidden="true" />
                          Print / PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFoodTripId(trip.id);
                            setFoodModalOpen(true);
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-xl border border-border bg-card px-3 text-[11.5px] font-semibold hover:bg-secondary/60"
                        >
                          <UtensilsCrossed className="size-3.5" aria-hidden="true" />
                          Order Food
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTdrTripId(trip.id);
                            setTdrModalOpen(true);
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-xl border border-border bg-card px-3 text-[11.5px] font-semibold hover:bg-secondary/60"
                        >
                          <FileText className="size-3.5" aria-hidden="true" />
                          File TDR
                        </button>
                        <a
                          href="https://www.irctc.co.in/nget/train-search"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-8 items-center gap-1 rounded-xl bg-success px-3 text-[11.5px] font-bold text-white hover:brightness-110"
                        >
                          IRCTC
                          <ExternalLink className="size-3" aria-hidden="true" />
                        </a>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setCancelReason(CANCEL_REASONS[0]);
                            setCancelTarget(trip);
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-xl border border-warning/40 bg-warning/10 px-3 text-[11.5px] font-bold text-warning hover:bg-warning/15"
                        >
                          <Ban className="size-3.5" aria-hidden="true" />
                          Cancel Ticket
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTripTarget(trip)}
                          className="inline-flex h-8 items-center gap-1 rounded-xl border border-danger/35 bg-danger/10 px-2.5 text-[11.5px] font-semibold text-danger hover:bg-danger/15"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        );

      case "food":
        return (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold">
                Booked Food History - E-pantry ({foodOrders.length})
              </h2>
              <button
                type="button"
                onClick={() => {
                  setFoodTripId(activeBookings[0]?.id ?? "");
                  setFoodModalOpen(true);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#ea580c] to-[#f97316] px-3.5 text-[12px] font-bold text-white"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                Order Demo Food
              </button>
            </div>
            {foodOrders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card p-6 text-center text-[13px] text-muted-foreground">
                No E-pantry orders yet. Click <strong>Order Demo Food</strong> to add a meal order.
              </div>
            ) : (
              foodOrders.map(renderTransactionCard)
            )}
          </div>
        );

      case "failed":
        return (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold">
                Failed Transactions ({failedTxns.length})
              </h2>
              <button
                type="button"
                onClick={handleRecordSampleFailedTxn}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-danger/35 bg-danger/10 px-3 text-[12px] font-semibold text-danger hover:bg-danger/15"
              >
                + Record Demo Failed Test
              </button>
            </div>
            {failedTxns.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card p-6 text-center text-[13px] text-muted-foreground">
                No failed transactions. You can trigger one from the checkout drawer (
                <strong>QR Pay → Simulate Failed Payment</strong>) or with the test button above.
              </div>
            ) : (
              failedTxns.map(renderTransactionCard)
            )}
          </div>
        );

      case "cancelled":
        return (
          <div className="space-y-3">
            <h2 className="font-display text-lg font-bold">
              Cancelled Tickets ({cancelledTickets.length})
            </h2>
            {cancelledTickets.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card p-6 text-center text-[13px] text-muted-foreground">
                No cancelled tickets yet. Cancel any ticket from <strong>My Bookings</strong> using
                the <strong>Confirm Cancel</strong> modal.
              </div>
            ) : (
              cancelledTickets.map((trip) => {
                const est = computeCancellationEstimate(trip);
                return (
                  <article
                    key={trip.id}
                    className="print-only-card rounded-2xl border border-danger/30 bg-card p-4 shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-danger/12 px-2 py-0.5 font-mono text-xs font-bold text-danger">
                            {trip.trainNo}
                          </span>
                          <h3 className="font-display text-base font-bold">{trip.trainName}</h3>
                          <span className="rounded-full border border-danger/30 bg-danger/10 px-2 py-0.5 text-[10.5px] font-bold text-danger">
                            Cancelled (Demo)
                          </span>
                        </div>
                        <p className="mt-1 text-[12.5px] text-muted-foreground">
                          {trip.boardingName} ({trip.boardingCode}) → {trip.toName} ({trip.toCode})
                          · {fmtDate(trip.journeyDate)} · {trip.travelClass} ({trip.quota})
                        </p>
                      </div>
                      <div className="text-right font-mono text-[12px]">
                        <p className="text-muted-foreground">
                          Paid: {fmtRupeesExact(trip.estimatedTotal)}
                        </p>
                        <p className="text-danger">Charge: -{fmtRupeesExact(est.charge)}</p>
                        <p className="text-[14px] font-extrabold text-success">
                          Refund: {fmtRupeesExact(est.refund)}
                        </p>
                      </div>
                    </div>
                    <div className="no-print mt-3 flex justify-end gap-2 border-t border-border/60 pt-2.5">
                      <button
                        type="button"
                        onClick={() => openSection("refund")}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-3 text-[11.5px] font-semibold hover:bg-secondary/60"
                      >
                        View Refund History
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTripTarget(trip)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-danger/30 px-2.5 text-[11.5px] font-semibold text-danger hover:bg-danger/10"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                        Delete
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        );

      case "tdr":
        return (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold">TDR History ({tdrRecords.length})</h2>
              <button
                type="button"
                onClick={() => {
                  setTdrTripId(activeBookings[0]?.id ?? trips[0]?.id ?? "");
                  setTdrModalOpen(true);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#114b9e] px-3.5 text-[12px] font-bold text-white dark:bg-sky-600"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                File Demo TDR
              </button>
            </div>
            {tdrRecords.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card p-6 text-center text-[13px] text-muted-foreground">
                No TDR (Ticket Deposit Receipt) filings yet. File one from{" "}
                <strong>My Bookings</strong> or click <strong>File Demo TDR</strong>.
              </div>
            ) : (
              tdrRecords.map(renderTransactionCard)
            )}
          </div>
        );

      case "refund":
        return (
          <div className="space-y-3">
            <h2 className="font-display text-lg font-bold">
              Ticket Refund History ({refundRecords.length})
            </h2>
            {refundRecords.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card p-6 text-center text-[13px] text-muted-foreground">
                No refunds recorded yet. Refunds appear automatically when you cancel a ticket or
                file a TDR.
              </div>
            ) : (
              refundRecords.map(renderTransactionCard)
            )}
          </div>
        );
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader />

      {/* Top Banner */}
      <div className="no-print bg-gradient-to-r from-[#ea580c] via-[#f97316] to-[#114b9e] text-white">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="grid size-12 shrink-0 place-items-center rounded-full border-2 border-white/60 bg-white/15 font-mono text-base font-bold">
                {user ? getInitials(user.name) : <UserRound className="size-5" aria-hidden="true" />}
              </div>
              <div>
                <h1 className="font-display text-xl font-bold tracking-tight sm:text-2xl">
                  {user ? user.name : "My Transactions & Profile"}
                </h1>
                <p className="text-[12.5px] text-white/90">
                  {user
                    ? `${user.email} · ${user.mobile}`
                    : "Sign in to manage bookings, E-pantry food, cancellations, TDR & refunds."}
                </p>
              </div>
            </div>

            <Link
              href="/trains"
              className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-[13px] font-bold text-[#114b9e] shadow-sm hover:brightness-95"
            >
              <TrainFront className="size-4" aria-hidden="true" />
              Search Trains
            </Link>
          </div>
        </div>
      </div>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6">
        {authLoading ? (
          <div className="shimmer h-40 rounded-2xl border border-border bg-card" />
        ) : !user ? (
          <div className="mx-auto max-w-lg rounded-2xl border border-border bg-card p-6 text-center shadow-sm sm:p-8">
            <ShieldCheck className="mx-auto size-10 text-primary" aria-hidden="true" />
            <h2 className="mt-3 font-display text-xl font-bold">Sign in to access your dashboard</h2>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted-foreground">
              You can search trains and compare split-ticket routes without logging in. Sign in to
              view My Bookings, Last Transaction, E-pantry Food, Failed Transactions, Cancelled
              Tickets, TDR History &amp; Ticket Refund History.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={() => openAuthModal("login")}
                className="cta-sheen inline-flex h-10 items-center rounded-xl bg-primary px-5 text-[13.5px] font-semibold text-primary-foreground shadow-[0_10px_24px_-10px_var(--primary)] hover:brightness-110"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => openAuthModal("signup")}
                className="inline-flex h-10 items-center rounded-xl border border-border bg-card px-5 text-[13.5px] font-semibold transition-colors hover:bg-secondary/60"
              >
                Create Account
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Primary Tabs */}
            <div className="no-print flex flex-wrap gap-2 border-b border-border pb-3">
              {(
                [
                  { id: "transactions", label: "My Transactions", icon: ReceiptText },
                  { id: "passengers", label: `Passengers (${passengers.length})`, icon: Users },
                  { id: "account", label: "Account", icon: UserRound },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTab(t.id);
                      if (t.id === "transactions") setMobileSectionOpen(false);
                    }}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold transition-colors",
                      active
                        ? "bg-[#114b9e] text-white dark:bg-sky-600"
                        : "border border-border bg-card text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            <p className="no-print rounded-xl border border-warning/35 bg-warning/10 px-4 py-2 text-[11.5px] font-medium text-foreground">
              <strong>DEMO / SAMPLE PROJECT:</strong> All bookings, E-pantry orders, failed
              payments, cancellations, TDR filings &amp; refunds here are saved in your app
              database for demo only — NOT real IRCTC transactions. Official bookings happen on{" "}
              <a
                href="https://www.irctc.co.in/nget/train-search"
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold underline"
              >
                irctc.co.in
              </a>
              .
            </p>

            {/* ==================== TAB 1: MY TRANSACTIONS (All 7 IRCTC Sections) ==================== */}
            {tab === "transactions" && (
              <div className="grid gap-5 lg:grid-cols-[310px_1fr]">
                {/* Left / Mobile Menu List matching IRCTC MY TRANSACTIONS */}
                <nav
                  aria-label="My Transactions menu"
                  className={cn(
                    "no-print overflow-hidden rounded-2xl border border-border bg-card shadow-sm",
                    mobileSectionOpen ? "hidden lg:block" : "block"
                  )}
                >
                  <div className="bg-gradient-to-r from-[#f97316] to-[#ea580c] px-4 py-3 text-center text-[13px] font-extrabold uppercase tracking-wider text-white">
                    My Transactions
                  </div>
                  <ul className="divide-y divide-border/70">
                    {MENU_ITEMS.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeSection === item.id;
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => openSection(item.id)}
                            className={cn(
                              "flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-[13.5px] font-medium transition-colors hover:bg-secondary/50",
                              isActive && "bg-[#114b9e]/8 font-semibold text-[#114b9e] dark:text-sky-300"
                            )}
                          >
                            <span className="flex min-w-0 items-center gap-3">
                              <Icon className="size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                              <span className="truncate">{item.label}</span>
                            </span>
                            <span className="flex shrink-0 items-center gap-1.5">
                              {typeof item.count === "number" && (
                                <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-[11px] font-bold text-foreground">
                                  {item.count}
                                </span>
                              )}
                              <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </nav>

                {/* Right / Mobile Detail View */}
                <section className={cn(!mobileSectionOpen ? "hidden lg:block" : "block")}>
                  <button
                    type="button"
                    onClick={() => setMobileSectionOpen(false)}
                    className="no-print mb-3 inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-[12px] font-semibold lg:hidden"
                  >
                    <ArrowLeft className="size-3.5" aria-hidden="true" />
                    Back to My Transactions
                  </button>
                  {renderSectionContent()}
                </section>
              </div>
            )}

            {/* ==================== TAB 2: MASTER PASSENGERS ==================== */}
            {tab === "passengers" && (
              <div className="space-y-4">
                <form
                  onSubmit={handleAddPassenger}
                  className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5"
                >
                  <h2 className="flex items-center gap-2 text-[15px] font-semibold">
                    <UserPlus className="size-4 text-primary" aria-hidden="true" />
                    Add Saved Passenger
                  </h2>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <input
                      type="text"
                      placeholder="Full Name (as per ID)"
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
                      onChange={(e) =>
                        setNewPax((p) => ({ ...p, gender: e.target.value as Gender }))
                      }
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
                      <option value="WS">Window Seat (WS)</option>
                      <option value="NO_PREF">No Preference</option>
                    </select>
                    <select
                      value={newPax.idType}
                      onChange={(e) =>
                        setNewPax((p) => ({
                          ...p,
                          idType: e.target.value as MasterPassenger["idType"],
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
                      placeholder="Last 4 digits of ID (optional)"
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
                    disabled={addingPax}
                    className="mt-3 h-10 rounded-xl bg-primary px-5 text-[13px] font-semibold text-primary-foreground hover:brightness-110 disabled:opacity-60"
                  >
                    {addingPax ? "Saving…" : "Save Passenger"}
                  </button>
                </form>

                {passengers.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-border bg-card p-6 text-center text-[13px] text-muted-foreground">
                    No saved passengers yet. Add frequent travellers above for one-tap autofill.
                  </p>
                ) : (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {passengers.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3.5 shadow-sm"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[14px] font-semibold">
                            {p.name}{" "}
                            <span className="font-normal text-muted-foreground">
                              ({p.age} yrs · {p.gender})
                            </span>
                          </p>
                          <p className="text-[11.5px] text-muted-foreground">
                            Pref: <strong>{p.berthPreference}</strong> · {p.idType}
                            {p.idLast4 ? ` ••••${p.idLast4}` : ""}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeletePassenger(p.id)}
                          aria-label={`Delete ${p.name}`}
                          className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-danger/10 hover:text-danger"
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ==================== TAB 3: ACCOUNT ==================== */}
            {tab === "account" && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                  <h2 className="text-[15px] font-semibold">Account Details</h2>
                  <dl className="mt-3 space-y-2.5 text-[13.5px]">
                    <div className="flex flex-wrap justify-between gap-2 border-b border-border/50 pb-2">
                      <dt className="text-muted-foreground">Full Name</dt>
                      <dd className="font-semibold">{user.name}</dd>
                    </div>
                    <div className="flex flex-wrap justify-between gap-2 border-b border-border/50 pb-2">
                      <dt className="text-muted-foreground">Email</dt>
                      <dd className="font-mono">{user.email}</dd>
                    </div>
                    <div className="flex flex-wrap justify-between gap-2 border-b border-border/50 pb-2">
                      <dt className="text-muted-foreground">Mobile</dt>
                      <dd className="font-mono">{user.mobile}</dd>
                    </div>
                    <div className="flex flex-wrap justify-between gap-2">
                      <dt className="text-muted-foreground">Member Since</dt>
                      <dd className="font-mono">
                        {new Date(user.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </dd>
                    </div>
                  </dl>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    await logout.mutateAsync();
                    toast.success("Logged out.");
                    router.push("/");
                  }}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-danger/35 bg-danger/10 px-5 text-[13px] font-semibold text-danger hover:bg-danger/15"
                >
                  <LogOut className="size-4" aria-hidden="true" />
                  Log Out
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* ==================== CONFIRM CANCEL TICKET MODAL ==================== */}
      {cancelTarget && (() => {
        const est = computeCancellationEstimate(cancelTarget);
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm cancel ticket"
            className="fixed inset-0 z-50 flex items-end justify-center bg-ink/55 p-3 backdrop-blur-[2px] sm:items-center"
          >
            <div className="w-full max-w-md rounded-2xl border border-warning/40 bg-card p-5 shadow-lift">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-warning/15 text-warning">
                    <AlertTriangle className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="font-display text-base font-bold">Confirm Ticket Cancellation?</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setCancelTarget(null)}
                  aria-label="Close"
                  className="grid size-8 place-items-center rounded-full hover:bg-secondary"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>

              <p className="mt-2 text-[13px] text-muted-foreground">
                <strong className="text-foreground">
                  {cancelTarget.trainNo} {cancelTarget.trainName}
                </strong>{" "}
                ({cancelTarget.boardingCode} → {cancelTarget.toCode}) ·{" "}
                {fmtDate(cancelTarget.journeyDate)}
              </p>

              <dl className="mt-3 space-y-1.5 rounded-xl border border-border bg-secondary/35 p-3 font-mono text-[12px]">
                <div className="flex justify-between">
                  <dt className="font-sans text-muted-foreground">Ticket Amount (Demo)</dt>
                  <dd>{fmtRupeesExact(cancelTarget.estimatedTotal)}</dd>
                </div>
                <div className="flex justify-between text-danger">
                  <dt className="font-sans">Cancellation Charge (Est.)</dt>
                  <dd>-{fmtRupeesExact(est.charge)}</dd>
                </div>
                <div className="flex justify-between border-t border-border/60 pt-1.5 text-[13.5px] font-bold text-success">
                  <dt className="font-sans">Refund to History (Demo)</dt>
                  <dd>{fmtRupeesExact(est.refund)}</dd>
                </div>
              </dl>

              <label className="mt-3 block text-[11.5px] font-semibold text-muted-foreground">
                Reason for Cancellation
                <select
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-input bg-background px-3 text-[13px] font-normal text-foreground"
                >
                  {CANCEL_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setCancelTarget(null)}
                  className="h-10 rounded-xl border border-border bg-card text-[13px] font-semibold hover:bg-secondary/60"
                >
                  Keep Ticket
                </button>
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={handleConfirmCancelTicket}
                  className="h-10 rounded-xl bg-danger text-[13px] font-bold text-white hover:brightness-110 disabled:opacity-60"
                >
                  {cancelling ? "Cancelling…" : "Confirm Cancel"}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ==================== CONFIRM DELETE MODAL ==================== */}
      {deleteTripTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm remove saved trip"
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/55 p-3 backdrop-blur-[2px] sm:items-center"
        >
          <div className="w-full max-w-md rounded-2xl border border-danger/30 bg-card p-5 shadow-lift">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-danger/12 text-danger">
                  <AlertTriangle className="size-5" aria-hidden="true" />
                </span>
                <h3 className="font-display text-base font-bold">Delete Record?</h3>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTripTarget(null)}
                aria-label="Close"
                className="grid size-8 place-items-center rounded-full hover:bg-secondary"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-2.5 text-[13px] text-muted-foreground">
              Permanently remove{" "}
              <strong className="text-foreground">
                {deleteTripTarget.trainNo} {deleteTripTarget.trainName}
              </strong>{" "}
              from your history?
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTripTarget(null)}
                className="h-10 rounded-xl border border-border bg-card text-[13px] font-semibold hover:bg-secondary/60"
              >
                Keep
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteTrip}
                className="h-10 rounded-xl bg-danger text-[13px] font-bold text-white hover:brightness-110"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== ORDER DEMO E-PANTRY FOOD MODAL ==================== */}
      {foodModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Order Demo E-pantry food"
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/55 p-3 backdrop-blur-[2px] sm:items-center"
        >
          <form
            onSubmit={handlePlaceFoodOrder}
            className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-card p-5 shadow-lift"
          >
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-display text-base font-bold">
                <UtensilsCrossed className="size-4 text-[#ea580c]" aria-hidden="true" />
                Order E-pantry Food (Demo)
              </h3>
              <button
                type="button"
                onClick={() => setFoodModalOpen(false)}
                aria-label="Close"
                className="grid size-8 place-items-center rounded-full hover:bg-secondary"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            {activeBookings.length > 0 && (
              <label className="mt-3 block text-[11.5px] font-semibold text-muted-foreground">
                Select Train Journey
                <select
                  value={foodTripId}
                  onChange={(e) => setFoodTripId(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-input bg-background px-3 text-[13px] font-normal text-foreground"
                >
                  {activeBookings.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.trainNo} · {t.trainName} ({t.boardingCode}→{t.toCode})
                    </option>
                  ))}
                </select>
              </label>
            )}

            <ul className="mt-3 divide-y divide-border/70 rounded-xl border border-border">
              {EPANTRY_MENU.map((item) => {
                const qty = foodCart[item.id] ?? 0;
                return (
                  <li key={item.id} className="flex items-center justify-between gap-2 px-3 py-2.5">
                    <div>
                      <p className="text-[13px] font-semibold">{item.name}</p>
                      <p className="font-mono text-[11.5px] text-muted-foreground">
                        ₹{item.price} · {item.tag}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setFoodCart((c) => ({ ...c, [item.id]: Math.max(0, (c[item.id] ?? 0) - 1) }))
                        }
                        className="grid size-7 place-items-center rounded-lg border border-border text-sm font-bold"
                      >
                        −
                      </button>
                      <span className="w-5 text-center font-mono text-[12.5px] font-bold">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setFoodCart((c) => ({ ...c, [item.id]: Math.min(6, (c[item.id] ?? 0) + 1) }))
                        }
                        className="grid size-7 place-items-center rounded-lg border border-border bg-secondary/50 text-sm font-bold"
                      >
                        +
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            <dl className="mt-3 space-y-1 rounded-xl bg-secondary/40 p-3 font-mono text-[12px]">
              <div className="flex justify-between">
                <dt className="font-sans text-muted-foreground">Subtotal</dt>
                <dd>{fmtRupeesExact(foodSubtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="font-sans text-muted-foreground">GST (5%)</dt>
                <dd>{fmtRupeesExact(foodGst)}</dd>
              </div>
              <div className="flex justify-between pt-1 text-[13.5px] font-bold">
                <dt className="font-sans">Total (Demo)</dt>
                <dd>{fmtRupeesExact(foodTotal)}</dd>
              </div>
            </dl>

            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={() => setFoodModalOpen(false)}
                className="h-10 rounded-xl border border-border px-4 text-[13px] font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={orderingFood || foodSubtotal === 0}
                className="h-10 flex-1 rounded-xl bg-[#ea580c] text-[13px] font-bold text-white hover:brightness-110 disabled:opacity-55"
              >
                {orderingFood ? "Saving…" : `Place Demo Order (${fmtRupeesExact(foodTotal)})`}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== FILE DEMO TDR MODAL ==================== */}
      {tdrModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="File Demo TDR"
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/55 p-3 backdrop-blur-[2px] sm:items-center"
        >
          <form
            onSubmit={handleFileTdr}
            className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-lift"
          >
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-display text-base font-bold">
                <FileText className="size-4 text-[#114b9e]" aria-hidden="true" />
                File TDR (Demo)
              </h3>
              <button
                type="button"
                onClick={() => setTdrModalOpen(false)}
                aria-label="Close"
                className="grid size-8 place-items-center rounded-full hover:bg-secondary"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            {trips.length === 0 ? (
              <p className="mt-3 text-[13px] text-muted-foreground">
                Please book a demo ticket first before filing a TDR.
              </p>
            ) : (
              <>
                <label className="mt-3 block text-[11.5px] font-semibold text-muted-foreground">
                  Select Ticket
                  <select
                    value={tdrTripId}
                    onChange={(e) => setTdrTripId(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-input bg-background px-3 text-[13px] font-normal text-foreground"
                  >
                    {trips.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.trainNo} · {t.trainName} ({t.boardingCode}→{t.toCode} · ₹
                        {t.estimatedTotal.toFixed(0)})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="mt-3 block text-[11.5px] font-semibold text-muted-foreground">
                  TDR Reason
                  <select
                    value={tdrReason}
                    onChange={(e) => setTdrReason(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-input bg-background px-3 text-[13px] font-normal text-foreground"
                  >
                    {TDR_REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="mt-3 block text-[11.5px] font-semibold text-muted-foreground">
                  Additional Note (optional)
                  <textarea
                    rows={2}
                    value={tdrNote}
                    onChange={(e) => setTdrNote(e.target.value)}
                    placeholder="e.g. Coach B2 AC stopped after Itarsi"
                    className="mt-1 w-full rounded-xl border border-input bg-background p-2.5 text-[13px] font-normal text-foreground"
                  />
                </label>
              </>
            )}

            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={() => setTdrModalOpen(false)}
                className="h-10 rounded-xl border border-border px-4 text-[13px] font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={filingTdr || trips.length === 0}
                className="h-10 flex-1 rounded-xl bg-[#114b9e] text-[13px] font-bold text-white hover:brightness-110 disabled:opacity-55 dark:bg-sky-600"
              >
                {filingTdr ? "Submitting…" : "Submit Demo TDR"}
              </button>
            </div>
          </form>
        </div>
      )}

      <SiteFooter />
    </div>
  );
}
