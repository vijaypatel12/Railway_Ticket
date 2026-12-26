"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  BookmarkCheck,
  ExternalLink,
  LogOut,
  Printer,
  ShieldCheck,
  TrainFront,
  Trash2,
  UserPlus,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { useAuth } from "@/features/auth/use-auth";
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

interface MasterPassenger {
  id: string;
  name: string;
  age: number;
  gender: Gender;
  berthPreference: BerthPreference;
  idType: "Aadhaar" | "PAN" | "Voter ID" | "Passport" | "Driving License";
  idLast4: string;
}

type DashboardTab = "trips" | "passengers" | "account";

export default function ProfilePage() {
  const router = useRouter();
  const { user, loading: authLoading, logout } = useAuth();
  const [tab, setTab] = useState<DashboardTab>("trips");
  const [trips, setTrips] = useState<SavedTrip[]>([]);
  const [passengers, setPassengers] = useState<MasterPassenger[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [deleteTripTarget, setDeleteTripTarget] = useState<SavedTrip | null>(null);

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
        fetch("/api/passengers", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      ])
        .then(([tripsJson, paxJson]) => {
          if (cancelled) return;
          if (tripsJson?.trips) setTrips(tripsJson.trips);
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
        toast.success("Saved trip plan removed from history.");
      } else {
        toast.error("Could not remove trip plan.");
      }
    } catch {
      toast.error("Network error.");
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader />

      {/* Top Banner */}
      <div className="no-print bg-gradient-to-r from-[#114b9e] via-[#1859b0] to-[#0f766e] text-white">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="grid size-12 shrink-0 place-items-center rounded-full border-2 border-white/60 bg-white/15 font-mono text-base font-bold">
                {user ? getInitials(user.name) : <UserRound className="size-5" aria-hidden="true" />}
              </div>
              <div>
                <h1 className="font-display text-xl font-bold tracking-tight sm:text-2xl">
                  {user ? user.name : "Your Travel Dashboard"}
                </h1>
                <p className="text-[12.5px] text-white/85">
                  {user
                    ? `${user.email} · ${user.mobile}`
                    : "Sign in to save trip itineraries, split plans, and passenger profiles."}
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

          {user && (
            <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <div className="rounded-xl bg-white/15 px-3.5 py-2.5">
                <p className="text-[11px] uppercase tracking-wider text-white/80">Saved Trips</p>
                <p className="font-mono text-xl font-extrabold">{trips.length}</p>
              </div>
              <div className="rounded-xl bg-white/15 px-3.5 py-2.5">
                <p className="text-[11px] uppercase tracking-wider text-white/80">
                  Saved Passengers
                </p>
                <p className="font-mono text-xl font-extrabold">{passengers.length}</p>
              </div>
              <div className="col-span-2 rounded-xl bg-white/15 px-3.5 py-2.5 sm:col-span-1">
                <p className="text-[11px] uppercase tracking-wider text-white/80">Booking Mode</p>
                <p className="text-[13px] font-bold">Official IRCTC Handoff</p>
              </div>
            </div>
          )}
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
              You can search trains, view availability, and compare split-ticket routes without
              logging in. Sign in to store your passenger list and saved trip plans securely in the
              database.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              <Link
                href="/login"
                className="inline-flex h-10 items-center rounded-xl bg-primary px-5 text-[13.5px] font-semibold text-primary-foreground hover:brightness-110"
              >
                Login
              </Link>
              <Link
                href="/signup"
                className="inline-flex h-10 items-center rounded-xl border border-border bg-card px-5 text-[13.5px] font-semibold hover:bg-secondary/60"
              >
                Create Account
              </Link>
              <Link
                href="/trains"
                className="inline-flex h-10 items-center rounded-xl border border-border bg-secondary/40 px-5 text-[13.5px] font-semibold hover:bg-secondary"
              >
                Search Without Login
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Tabs */}
            <div className="no-print flex flex-wrap gap-2 border-b border-border pb-3">
              {(
                [
                  { id: "trips", label: `Saved Trips (${trips.length})`, icon: BookmarkCheck },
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
                    onClick={() => setTab(t.id)}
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

            {/* Notice */}
            <p className="no-print rounded-xl border border-border bg-secondary/35 px-4 py-2.5 text-[12px] text-muted-foreground">
              This dashboard stores your planned itineraries and passenger profiles. Actual railway
              tickets, PNRs, payments, cancellations, and refunds are handled exclusively by{" "}
              <strong className="text-foreground">IRCTC (irctc.co.in)</strong>.
            </p>

            {/* ==================== TAB 1: SAVED TRIPS ==================== */}
            {tab === "trips" && (
              <div className="space-y-3">
                {loadingData ? (
                  <div className="shimmer h-36 rounded-2xl border border-border bg-card" />
                ) : trips.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
                    <BookmarkCheck className="mx-auto size-9 text-muted-foreground/50" aria-hidden="true" />
                    <h3 className="mt-2.5 font-display text-base font-semibold">
                      No saved trip plans yet
                    </h3>
                    <p className="mx-auto mt-1 max-w-sm text-[13px] text-muted-foreground">
                      Search a train, pick Direct or Split-Ticket, enter passenger details, and click
                      &ldquo;Save Trip Plan&rdquo; before continuing to IRCTC.
                    </p>
                    <Link
                      href="/trains"
                      className="mt-4 inline-flex h-10 items-center rounded-xl bg-primary px-5 text-[13px] font-semibold text-primary-foreground"
                    >
                      Plan a Journey
                    </Link>
                  </div>
                ) : (
                  trips.map((trip) => (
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
                                Split Itinerary (2 legs)
                              </span>
                            )}
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-[10.5px] font-semibold",
                                trip.status === "DEMO_BOOKED"
                                  ? "bg-warning/15 text-warning"
                                  : "bg-secondary text-secondary-foreground"
                              )}
                            >
                              {trip.status === "DEMO_BOOKED"
                                ? "Demo Ticket (Sample Only)"
                                : trip.status === "REDIRECTED_TO_IRCTC"
                                  ? "Sent to IRCTC"
                                  : "Planned"}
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
                            Est. incl. GST ({fmtRupeesExact(trip.gstTotal)})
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
                        <span className="font-mono text-[11px] text-muted-foreground">
                          Contact: {trip.contactMobile}
                        </span>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-[12px] font-semibold hover:bg-secondary/60"
                          >
                            <Printer className="size-3.5" aria-hidden="true" />
                            Print / PDF
                          </button>
                          <a
                            href="https://www.irctc.co.in/nget/train-search"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-success px-3.5 text-[12px] font-bold text-white hover:brightness-110"
                          >
                            Continue on IRCTC
                            <ExternalLink className="size-3.5" aria-hidden="true" />
                          </a>
                          <button
                            type="button"
                            onClick={() => setDeleteTripTarget(trip)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-danger/35 bg-danger/10 px-3 text-[12px] font-semibold text-danger hover:bg-danger/15"
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                            Remove
                          </button>
                        </div>
                      </div>
                    </article>
                  ))
                )}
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

      {/* Confirm Delete Trip Modal */}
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
                <h3 className="font-display text-base font-bold">Remove Saved Trip?</h3>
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
              Remove{" "}
              <strong className="text-foreground">
                {deleteTripTarget.trainNo} {deleteTripTarget.trainName} (
                {deleteTripTarget.boardingCode} → {deleteTripTarget.toCode})
              </strong>{" "}
              from your dashboard history?
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTripTarget(null)}
                className="h-10 rounded-xl border border-border bg-card text-[13px] font-semibold hover:bg-secondary/60"
              >
                Keep Trip
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteTrip}
                className="h-10 rounded-xl bg-danger text-[13px] font-bold text-white hover:brightness-110"
              >
                Confirm Remove
              </button>
            </div>
          </div>
        </div>
      )}

      <SiteFooter />
    </div>
  );
}
