/* ---------------------------------------------------------------------------
   Indian Railways booking rules, classes, quotas, charting rules, payment
   charges & refund slabs — shared reference data for UI and calculators.
--------------------------------------------------------------------------- */

export type FullTravelClass = "2S" | "SL" | "3E" | "3A" | "2A" | "1A" | "CC" | "EC";
export type FullQuota = "GN" | "LD" | "TQ" | "SS" | "PT";
export type TrainType =
  | "SF Express"
  | "Mail/Express"
  | "Amrit Bharat"
  | "AC Express"
  | "Rajdhani"
  | "Shatabdi"
  | "Vande Bharat"
  | "Intercity";

export type ChartType = "STANDARD_2STAGE" | "DYNAMIC_FLEXI" | "CURRENT_BOOKING" | "CHAIR_CAR";

export interface ClassMeta {
  code: FullTravelClass;
  name: string;
  shortName: string;
  isAC: boolean;
  berthLayout: string;
  tatkalOpen: string;
  gstRate: number;
  baseResCharge: number;
  sfCharge: number;
  description: string;
}

export const CLASS_META: Record<FullTravelClass, ClassMeta> = {
  "2S": {
    code: "2S",
    name: "Second Sitting (Reserved)",
    shortName: "2S",
    isAC: false,
    berthLayout: "Bench / Window Chair (3+3)",
    tatkalOpen: "11:00 AM (1 day before)",
    gstRate: 0,
    baseResCharge: 15,
    sfCharge: 15,
    description: "Budget reserved seating for daytime & short intercity journeys.",
  },
  SL: {
    code: "SL",
    name: "Sleeper Class",
    shortName: "Sleeper",
    isAC: false,
    berthLayout: "3-Tier non-AC berths (LB, MB, UB, SL, SU)",
    tatkalOpen: "11:00 AM (1 day before)",
    gstRate: 0,
    baseResCharge: 20,
    sfCharge: 30,
    description: "Most popular non-AC overnight class with open windows & ceiling fans.",
  },
  "3E": {
    code: "3E",
    name: "AC 3-Tier Economy",
    shortName: "3E",
    isAC: true,
    berthLayout: "3-Tier AC (80/83 berths, individual AC vents)",
    tatkalOpen: "10:00 AM (1 day before)",
    gstRate: 0.05,
    baseResCharge: 40,
    sfCharge: 45,
    description: "Value AC sleeper coach slightly cheaper than standard 3A with modern interiors.",
  },
  "3A": {
    code: "3A",
    name: "AC 3-Tier",
    shortName: "3rd AC",
    isAC: true,
    berthLayout: "3-Tier AC (LB, MB, UB, SL, SU + bedding)",
    tatkalOpen: "10:00 AM (1 day before)",
    gstRate: 0.05,
    baseResCharge: 40,
    sfCharge: 45,
    description: "Air-conditioned 3-tier sleeper with linen/blanket & curtains on side berths.",
  },
  "2A": {
    code: "2A",
    name: "AC 2-Tier",
    shortName: "2nd AC",
    isAC: true,
    berthLayout: "2-Tier AC (LB, UB, SL, SU + curtains)",
    tatkalOpen: "10:00 AM (1 day before)",
    gstRate: 0.05,
    baseResCharge: 50,
    sfCharge: 45,
    description: "Spacious 2-tier AC sleeper with privacy curtains, fewer passengers & bedding.",
  },
  "1A": {
    code: "1A",
    name: "AC First Class",
    shortName: "1st AC",
    isAC: true,
    berthLayout: "Private lockable 2-berth coupe / 4-berth cabin",
    tatkalOpen: "Not available in Tatkal",
    gstRate: 0.05,
    baseResCharge: 60,
    sfCharge: 75,
    description: "Premium lockable cabin/coupe; berth numbers allotted at chart preparation.",
  },
  CC: {
    code: "CC",
    name: "AC Chair Car",
    shortName: "CC",
    isAC: true,
    berthLayout: "Reclining AC seats (3+2)",
    tatkalOpen: "10:00 AM (1 day before)",
    gstRate: 0.05,
    baseResCharge: 40,
    sfCharge: 45,
    description: "Air-conditioned reclining seats for fast daytime Shatabdi/Vande Bharat runs.",
  },
  EC: {
    code: "EC",
    name: "Executive Chair Car",
    shortName: "EC",
    isAC: true,
    berthLayout: "Wide 2+2 reclining / rotatable AC seats",
    tatkalOpen: "Not available in Tatkal",
    gstRate: 0.05,
    baseResCharge: 60,
    sfCharge: 75,
    description: "Premium extra-legroom AC seating with onboard catering & spacious aisles.",
  },
};

export interface QuotaMeta {
  code: FullQuota;
  name: string;
  shortName: string;
  rule: string;
  opensWhen: string;
  hasRAC: boolean;
}

export const QUOTA_META: Record<FullQuota, QuotaMeta> = {
  GN: {
    code: "GN",
    name: "General Quota",
    shortName: "GN",
    rule: "Open to all passengers with standard base fare & RAC/WL rules.",
    opensWhen: "60 days before journey (8:00 AM IST)",
    hasRAC: true,
  },
  LD: {
    code: "LD",
    name: "Ladies Quota",
    shortName: "LD",
    rule: "Solo female passengers, groups of females, or children under 12 travelling with them.",
    opensWhen: "60 days before journey (8:00 AM IST)",
    hasRAC: true,
  },
  TQ: {
    code: "TQ",
    name: "Tatkal Quota",
    shortName: "TQ",
    rule: "Urgent travel; surcharge applies (10%–30%), max 4 passengers/PNR, no RAC, no refund on CNF cancel.",
    opensWhen: "10:00 AM (AC) / 11:00 AM (Non-AC), 1 day prior",
    hasRAC: false,
  },
  PT: {
    code: "PT",
    name: "Premium Tatkal",
    shortName: "PT",
    rule: "Dynamic Tatkal pricing based on demand; confirmed tickets only, no WL/RAC, no cancellation refund.",
    opensWhen: "10:00 AM (AC) / 11:00 AM (Non-AC), 1 day prior",
    hasRAC: false,
  },
  SS: {
    code: "SS",
    name: "Lower Berth / Sr. Citizen",
    shortName: "SS",
    rule: "Men 60+ & women 45+ (max 2 passengers together) auto-assigned lower berths when available.",
    opensWhen: "60 days before journey (8:00 AM IST)",
    hasRAC: true,
  },
};

export const FULL_QUOTAS: FullQuota[] = ["GN", "LD", "TQ", "SS", "PT"];
export const CLASS_DISPLAY_ORDER: FullTravelClass[] = ["2S", "SL", "3E", "3A", "2A", "1A", "CC", "EC"];

export interface PaymentMethodInfo {
  method: string;
  gatewayFee: string;
  settlementTime: string;
  refundTime: string;
}

export const PAYMENT_METHODS: PaymentMethodInfo[] = [
  {
    method: "UPI / BHIM (GPay, PhonePe, Paytm)",
    gatewayFee: "₹10 + GST (Non-AC) / ₹20 + GST (AC) IRCTC fee + ₹0–₹10 PG",
    settlementTime: "Instant",
    refundTime: "1–3 business days",
  },
  {
    method: "Debit Card / RuPay / Credit Card",
    gatewayFee: "1.0%–1.8% + GST payment gateway charge",
    settlementTime: "Instant",
    refundTime: "3–7 business days",
  },
  {
    method: "Net Banking",
    gatewayFee: "₹10–₹15 + GST per transaction",
    settlementTime: "Instant",
    refundTime: "3–5 business days",
  },
  {
    method: "IRCTC eWallet",
    gatewayFee: "₹10 + GST flat fee, fastest checkout for Tatkal",
    settlementTime: "Instant (Pre-loaded)",
    refundTime: "24 hours",
  },
];

export interface RefundSlab {
  window: string;
  nonAC: string;
  ac: string;
  note: string;
}

export const REFUND_SLABS: RefundSlab[] = [
  {
    window: "More than 48 hrs before departure",
    nonAC: "₹60 (2S) / ₹120 (SL) flat",
    ac: "₹180 (3A/3E/CC) / ₹200 (2A) / ₹240 (1A/EC)",
    note: "Per passenger clerkage/cancellation charge deducted.",
  },
  {
    window: "48 hrs to 12 hrs before departure",
    nonAC: "25% of fare (min flat fee)",
    ac: "25% of fare (min flat fee)",
    note: "Applies on confirmed tickets only.",
  },
  {
    window: "12 hrs to 4 hrs before departure (pre-chart)",
    nonAC: "50% of fare (min flat fee)",
    ac: "50% of fare (min flat fee)",
    note: "Must cancel before 1st chart preparation.",
  },
  {
    window: "After Chart Preparation / WL / RAC",
    nonAC: "₹0 on CNF (file TDR if eligible); WL auto-refunded minus ₹60",
    ac: "₹0 on CNF (file TDR if eligible); WL auto-refunded minus ₹65",
    note: "RAC/WL can cancel up to 30 mins before departure.",
  },
];

export const RAILWAY_BOOKING_CRITERIA = [
  {
    title: "Advance Reservation Period (ARP)",
    detail: "60 days prior to the date of journey (excluding the day of journey) from the train's originating station.",
  },
  {
    title: "Passengers per Ticket",
    detail: "Max 6 passengers per General PNR (max 4 in Tatkal). Up to 2 tickets/month without Aadhaar; 24 with Aadhaar link.",
  },
  {
    title: "Valid ID Proofs (mandatory during travel)",
    detail: "Original Aadhaar, PAN Card, Voter ID, Passport, Driving License, or DigiLocker / mAadhaar verified ID.",
  },
  {
    title: "Child Fare Policy",
    detail: "Below 5 years: Free (no berth). 5–11 years: Full fare if berth needed, half fare if travelling without berth.",
  },
  {
    title: "Chart Preparation Rule",
    detail: "1st Chart ~4 hrs prior (or ~8 PM previous evening for morning trains). Final/2nd Chart 30 mins prior to departure.",
  },
  {
    title: "Status Meanings (CNF / RAC / WL / REGRET)",
    detail: "CNF: Confirmed berth. RAC: Guaranteed boarding with shared seat. WL: Waitlisted (e-ticket auto-cancels if unconfirmed). REGRET: Booking closed.",
  },
  {
    title: "Current Booking & Auto-Upgrade",
    detail: "Vacant berths after 1st chart open under Current Booking up to 30 mins before departure at base fare. Free auto-upgradation can promote SL→3A or 3A→2A.",
  },
  {
    title: "Travel Insurance (Optional)",
    detail: "₹0.45 per passenger (incl. GST) on e-tickets covering accidental injury, disability, or loss of life during the journey.",
  },
];

export const DAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"] as const;
export const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
export const DAY_FULL_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export const CHART_TYPE_LABELS: Record<
  ChartType,
  { badge: string; shortDesc: string; color: "success" | "warning" | "primary" }
> = {
  STANDARD_2STAGE: {
    badge: "2-Stage Chart (1st + Final)",
    shortDesc: "1st chart ~4h prior (or prev night for morning trains), Final chart 30m before departure.",
    color: "primary",
  },
  DYNAMIC_FLEXI: {
    badge: "Flexi-Fare Chart (Dynamic)",
    shortDesc: "Dynamic surge slabs (+10% per 10% seats filled) up to 1.4x–1.5x; 2-stage chart preparation.",
    color: "warning",
  },
  CURRENT_BOOKING: {
    badge: "Current Booking Open",
    shortDesc: "Post-chart vacant berths available at base fare until 30 minutes prior to departure.",
    color: "success",
  },
  CHAIR_CAR: {
    badge: "Daytime Seat Chart",
    shortDesc: "Assigned reclining seats (no berths); 1st chart ~3–4h prior, Final chart 30m prior.",
    color: "primary",
  },
};
