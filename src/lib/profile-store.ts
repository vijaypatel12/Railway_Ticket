import {
  DEMO_BOOKINGS_STORAGE_KEY,
  SAVED_DEMO_PASSENGERS,
  type BerthPreference,
  type DemoBookingReceipt,
  type Gender,
} from "@/lib/booking";

/* ---------------------------------------------------------------------------
   Local profile & transaction store (client-side localStorage).
   Powers the IRCTC-style /profile & My Transactions hub cleanly across reloads
   and shares the Master Passenger List with BookingFlowDrawer.
--------------------------------------------------------------------------- */

export interface SavedPassenger {
  id: string;
  name: string;
  age: number;
  gender: Gender;
  berthPreference: BerthPreference;
  idType: "Aadhaar" | "PAN" | "Voter ID" | "Passport" | "Driving License";
  idLast4: string;
}

export interface FoodOrder {
  id: string;
  pnr: string;
  trainNo: string;
  stationName: string;
  mealName: string;
  price: number;
  qty: number;
  total: number;
  orderedAt: string;
  status: "Confirmed" | "Delivered" | "Cancelled";
}

export interface FailedTransaction {
  id: string;
  trainNo: string;
  route: string;
  amount: number;
  mode: string;
  reason: string;
  at: string;
}

export interface CancelledTicket {
  pnr: string;
  trainNo: string;
  trainName: string;
  route: string;
  journeyDate: string;
  travelClass: string;
  passengersCount: number;
  farePaid: number;
  cancellationCharge: number;
  refundAmount: number;
  cancelledAt: string;
}

export interface TdrRecord {
  id: string;
  pnr: string;
  trainNo: string;
  reason: string;
  refundEstimate: number;
  filedAt: string;
  status: "Under Review" | "Submitted to Zonal Railway";
}

export interface RefundRecord {
  id: string;
  pnr: string;
  type: "Cancellation" | "TDR" | "Failed Txn";
  amount: number;
  mode: string;
  status: "Processed" | "Pending" | "In Review";
  refId: string;
  date: string;
}

export interface ProfileData {
  bookings: DemoBookingReceipt[];
  cancelled: CancelledTicket[];
  foodOrders: FoodOrder[];
  failedTxns: FailedTransaction[];
  tdrs: TdrRecord[];
  refunds: RefundRecord[];
  savedPassengers: SavedPassenger[];
  walletBalance: number;
}

const KEYS = {
  cancelled: "book_ticket_app_cancelled_v1",
  food: "book_ticket_app_epantry_v1",
  failed: "book_ticket_app_failed_txns_v1",
  tdrs: "book_ticket_app_tdrs_v1",
  refunds: "book_ticket_app_refunds_v1",
  passengers: "book_ticket_app_master_passengers_v1",
  wallet: "book_ticket_app_demo_wallet_v1",
} as const;

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, val: T): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    /* ignore storage quota issues */
  }
}

function defaultMasterPassengers(): SavedPassenger[] {
  return SAVED_DEMO_PASSENGERS.map((p, idx) => ({
    id: `saved-default-${idx}`,
    name: p.name,
    age: typeof p.age === "number" ? p.age : 25,
    gender: p.gender,
    berthPreference: p.berthPreference,
    idType: "Aadhaar",
    idLast4: String(4210 + idx * 111),
  }));
}

export function loadProfileData(): ProfileData {
  const bookings = readJson<DemoBookingReceipt[]>(DEMO_BOOKINGS_STORAGE_KEY, []);
  const savedPassengers = readJson<SavedPassenger[]>(KEYS.passengers, defaultMasterPassengers());
  return {
    bookings,
    cancelled: readJson<CancelledTicket[]>(KEYS.cancelled, []),
    foodOrders: readJson<FoodOrder[]>(KEYS.food, []),
    failedTxns: readJson<FailedTransaction[]>(KEYS.failed, []),
    tdrs: readJson<TdrRecord[]>(KEYS.tdrs, []),
    refunds: readJson<RefundRecord[]>(KEYS.refunds, []),
    savedPassengers: savedPassengers.length > 0 ? savedPassengers : defaultMasterPassengers(),
    walletBalance: readJson<number>(KEYS.wallet, 2500),
  };
}

export function saveMasterPassengers(list: SavedPassenger[]): void {
  writeJson(KEYS.passengers, list);
}

export function getSavedPassengersForBooking(): SavedPassenger[] {
  const list = readJson<SavedPassenger[]>(KEYS.passengers, []);
  return list.length > 0 ? list : defaultMasterPassengers();
}

export function cancelBookingTicket(pnr: string): ProfileData {
  const data = loadProfileData();
  const target = data.bookings.find((b) => b.pnr === pnr);
  if (!target) return data;

  const isAC = ["3E", "3A", "2A", "1A", "CC", "EC"].includes(target.travelClass);
  const perPaxDeduct = isAC ? 180 : 60;
  const maxDeduct = Math.max(0, target.fare.ticketTotalWithGst);
  const cancellationCharge = Math.min(
    maxDeduct,
    perPaxDeduct * Math.max(1, target.fare.payingPassengers)
  );
  const refundAmount = Math.max(
    0,
    Math.round((target.fare.ticketTotalWithGst - cancellationCharge) * 100) / 100
  );
  const nowStr = new Date().toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const cancelledItem: CancelledTicket = {
    pnr: target.pnr,
    trainNo: target.trainNo,
    trainName: target.trainName,
    route: `${target.boardingCode} → ${target.to}`,
    journeyDate: target.journeyDate,
    travelClass: target.travelClass,
    passengersCount: target.passengers.length,
    farePaid: target.fare.grandTotal,
    cancellationCharge,
    refundAmount,
    cancelledAt: nowStr,
  };

  const refundItem: RefundRecord = {
    id: `REF${Date.now().toString().slice(-7)}`,
    pnr: target.pnr,
    type: "Cancellation",
    amount: refundAmount,
    mode: target.paymentMode,
    status: "Processed",
    refId: `RFD${target.pnr.slice(-6)}`,
    date: nowStr,
  };

  const nextBookings = data.bookings.filter((b) => b.pnr !== pnr);
  const nextCancelled = [cancelledItem, ...data.cancelled];
  const nextRefunds = [refundItem, ...data.refunds];
  const nextWallet = Math.round((data.walletBalance + refundAmount) * 100) / 100;

  writeJson(DEMO_BOOKINGS_STORAGE_KEY, nextBookings);
  writeJson(KEYS.cancelled, nextCancelled);
  writeJson(KEYS.refunds, nextRefunds);
  writeJson(KEYS.wallet, nextWallet);

  return {
    ...data,
    bookings: nextBookings,
    cancelled: nextCancelled,
    refunds: nextRefunds,
    walletBalance: nextWallet,
  };
}

export function placeFoodOrder(opts: {
  pnr: string;
  trainNo: string;
  stationName: string;
  mealName: string;
  price: number;
  qty: number;
}): ProfileData {
  const data = loadProfileData();
  const order: FoodOrder = {
    id: `FOOD${Date.now().toString().slice(-7)}`,
    pnr: opts.pnr,
    trainNo: opts.trainNo,
    stationName: opts.stationName,
    mealName: opts.mealName,
    price: opts.price,
    qty: opts.qty,
    total: opts.price * opts.qty,
    orderedAt: new Date().toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }),
    status: "Confirmed",
  };
  const next = [order, ...data.foodOrders];
  writeJson(KEYS.food, next);
  return { ...data, foodOrders: next };
}

export function fileTdrRequest(opts: {
  pnr: string;
  trainNo: string;
  reason: string;
  refundEstimate: number;
}): ProfileData {
  const data = loadProfileData();
  const nowStr = new Date().toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const tdr: TdrRecord = {
    id: `TDR${Date.now().toString().slice(-7)}`,
    pnr: opts.pnr,
    trainNo: opts.trainNo,
    reason: opts.reason,
    refundEstimate: opts.refundEstimate,
    filedAt: nowStr,
    status: "Under Review",
  };
  const refund: RefundRecord = {
    id: `REF${Date.now().toString().slice(-7)}T`,
    pnr: opts.pnr,
    type: "TDR",
    amount: opts.refundEstimate,
    mode: "Original Source",
    status: "In Review",
    refId: tdr.id,
    date: nowStr,
  };
  const nextTdrs = [tdr, ...data.tdrs];
  const nextRefunds = [refund, ...data.refunds];
  writeJson(KEYS.tdrs, nextTdrs);
  writeJson(KEYS.refunds, nextRefunds);
  return { ...data, tdrs: nextTdrs, refunds: nextRefunds };
}

export function addSampleFailedTxn(): ProfileData {
  const data = loadProfileData();
  const nowStr = new Date().toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
  const fail: FailedTransaction = {
    id: `TXNF${Date.now().toString().slice(-6)}`,
    trainNo: "11061",
    route: "PPI → JBP",
    amount: 543.6,
    mode: "UPI_QR",
    reason: "Bank server timed out before confirmation (demo). Auto-refund queued.",
    at: nowStr,
  };
  const refund: RefundRecord = {
    id: `REF${Date.now().toString().slice(-6)}F`,
    pnr: "PENDING",
    type: "Failed Txn",
    amount: 543.6,
    mode: "UPI_QR",
    status: "Pending",
    refId: fail.id,
    date: nowStr,
  };
  const nextFailed = [fail, ...data.failedTxns];
  const nextRefunds = [refund, ...data.refunds];
  writeJson(KEYS.failed, nextFailed);
  writeJson(KEYS.refunds, nextRefunds);
  return { ...data, failedTxns: nextFailed, refunds: nextRefunds };
}

export const EPANTRY_MENU = [
  { name: "Standard Veg Thali", price: 140, desc: "Dal, Paneer, 4 Roti, Rice, Pickle" },
  { name: "Veg Biryani + Raita", price: 130, desc: "Fragrant basmati rice with raita" },
  { name: "Chicken Biryani", price: 180, desc: "Hyderabadi style with salan" },
  { name: "Masala Dosa + Sambar", price: 90, desc: "Freshly packed South Indian combo" },
  { name: "Rajma Chawal Bowl", price: 110, desc: "Comfort meal bowl" },
  { name: "Masala Chai + 2 Samosa", price: 45, desc: "Evening snack combo" },
  { name: "Rail Neer (1L Bottle)", price: 15, desc: "Packaged drinking water" },
] as const;

export const TDR_REASONS = [
  "Train running late by more than 3 hours and passenger did not travel",
  "AC failure / coach downgraded during journey",
  "Train cancelled by Indian Railways",
  "Train diverted and did not touch boarding/destination station",
  "Difference of fare when passenger travelled in lower class",
  "Partial waitlist — confirmed passengers did not travel",
] as const;
