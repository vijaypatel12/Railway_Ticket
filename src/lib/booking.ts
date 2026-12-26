import type { FullTravelClass } from "@/lib/rail-rules";
import type { ClassFareDetail, TrainSearchEntry } from "@/lib/train-catalog";

export type Gender = "Male" | "Female" | "Transgender";
export type BerthPreference = "NO_PREF" | "LB" | "MB" | "UB" | "SL" | "SU" | "WS";
export type PaymentMode = "UPI_QR" | "CARD" | "NETBANKING" | "WALLET";

export interface PassengerInput {
  id: string;
  name: string;
  age: number | "";
  gender: Gender;
  berthPreference: BerthPreference;
  childNeedsBerth: boolean;
  nationality: string;
}

export interface BerthOption {
  code: BerthPreference;
  label: string;
}

export function berthOptionsForClass(cls: FullTravelClass): BerthOption[] {
  if (cls === "2S" || cls === "CC" || cls === "EC") {
    return [
      { code: "NO_PREF", label: "No Preference" },
      { code: "WS", label: "Window Seat" },
    ];
  }
  if (cls === "1A") {
    return [
      { code: "NO_PREF", label: "No Preference" },
      { code: "LB", label: "Lower Berth (Cabin)" },
      { code: "UB", label: "Upper Berth (Cabin)" },
    ];
  }
  if (cls === "2A") {
    return [
      { code: "NO_PREF", label: "No Preference" },
      { code: "LB", label: "Lower Berth (LB)" },
      { code: "UB", label: "Upper Berth (UB)" },
      { code: "SL", label: "Side Lower (SL)" },
      { code: "SU", label: "Side Upper (SU)" },
    ];
  }
  return [
    { code: "NO_PREF", label: "No Preference" },
    { code: "LB", label: "Lower Berth (LB)" },
    { code: "MB", label: "Middle Berth (MB)" },
    { code: "UB", label: "Upper Berth (UB)" },
    { code: "SL", label: "Side Lower (SL)" },
    { code: "SU", label: "Side Upper (SU)" },
  ];
}

export interface PaymentModeMeta {
  id: PaymentMode;
  title: string;
  subtitle: string;
  badge?: string;
}

export const PAYMENT_MODE_OPTIONS: PaymentModeMeta[] = [
  {
    id: "UPI_QR",
    title: "UPI / PhonePe QR Code",
    subtitle: "Scan your added PhonePe QR · lowest IRCTC convenience fee",
    badge: "Added QR",
  },
  {
    id: "WALLET",
    title: "IRCTC eWallet (Demo)",
    subtitle: "Instant simulated wallet deduction · ₹11.80 fee incl. GST",
  },
  {
    id: "CARD",
    title: "Debit / Credit Card (Demo)",
    subtitle: "Simulated card checkout · no real card details collected",
  },
  {
    id: "NETBANKING",
    title: "Net Banking (Demo)",
    subtitle: "Simulated bank transfer confirmation",
  },
];

export interface PassengerFareLine {
  passenger: PassengerInput;
  fareType: "FREE_INFANT" | "HALF_CHILD" | "FULL";
  baseFare: number;
  charges: number; // res + sf + catering + dynamic + tatkal
  gst: number;
  insurance: number;
  total: number;
}

export interface BookingFareSummary {
  lines: PassengerFareLine[];
  totalPassengers: number;
  payingPassengers: number;
  infantCount: number;
  baseFareTotal: number;
  reservationTotal: number;
  superfastTotal: number;
  cateringTotal: number;
  dynamicTotal: number;
  tatkalTotal: number;
  ticketSubtotalBeforeGst: number;
  gstRatePct: number;
  gstTotal: number;
  ticketTotalWithGst: number;
  insuranceOpted: boolean;
  insurancePerPassenger: number;
  insuranceTotal: number;
  convenienceBase: number;
  convenienceGst: number;
  convenienceTotal: number;
  grandTotal: number;
}

export const DEMO_INSURANCE_PER_PAX = 0.45; // ₹0.45 incl. GST

export function computeBookingFare(opts: {
  passengers: PassengerInput[];
  cls: ClassFareDetail;
  insuranceOpted: boolean;
  paymentMode: PaymentMode;
}): BookingFareSummary {
  const { passengers, cls, insuranceOpted, paymentMode } = opts;

  let baseFareTotal = 0;
  let reservationTotal = 0;
  let superfastTotal = 0;
  let cateringTotal = 0;
  let dynamicTotal = 0;
  let tatkalTotal = 0;
  let payingPassengers = 0;
  let infantCount = 0;
  let gstTotal = 0;
  let insuranceTotal = 0;

  const lines: PassengerFareLine[] = passengers.map((p) => {
    const ageNum = typeof p.age === "number" ? p.age : 0;
    if (ageNum > 0 && ageNum < 5) {
      infantCount += 1;
      return {
        passenger: p,
        fareType: "FREE_INFANT",
        baseFare: 0,
        charges: 0,
        gst: 0,
        insurance: 0,
        total: 0,
      };
    }

    payingPassengers += 1;
    const isHalfChild = ageNum >= 5 && ageNum <= 11 && !p.childNeedsBerth;
    const baseFare = isHalfChild ? Math.round((cls.baseFare * 0.5) / 5) * 5 : cls.baseFare;
    const res = cls.reservationCharge;
    const sf = cls.superfastCharge;
    const cat = cls.cateringCharge;
    const dyn = isHalfChild ? 0 : cls.dynamicCharge;
    const tq = isHalfChild ? Math.round((cls.tatkalCharge * 0.5) / 5) * 5 : cls.tatkalCharge;
    const charges = res + sf + cat + dyn + tq;
    const subtotal = baseFare + charges;
    const gst = cls.isAC ? Math.round(subtotal * 0.05) : 0;
    const ins = insuranceOpted ? DEMO_INSURANCE_PER_PAX : 0;

    baseFareTotal += baseFare;
    reservationTotal += res;
    superfastTotal += sf;
    cateringTotal += cat;
    dynamicTotal += dyn;
    tatkalTotal += tq;
    gstTotal += gst;
    insuranceTotal = Math.round((insuranceTotal + ins) * 100) / 100;

    return {
      passenger: p,
      fareType: isHalfChild ? "HALF_CHILD" : "FULL",
      baseFare,
      charges,
      gst,
      insurance: ins,
      total: Math.round((subtotal + gst + ins) * 100) / 100,
    };
  });

  const ticketSubtotalBeforeGst =
    baseFareTotal + reservationTotal + superfastTotal + cateringTotal + dynamicTotal + tatkalTotal;
  const ticketTotalWithGst = ticketSubtotalBeforeGst + gstTotal;

  // IRCTC convenience fee + 18% GST (charged per ticket, 0 if no paying passengers)
  let convenienceBase = 0;
  if (payingPassengers > 0) {
    if (paymentMode === "UPI_QR") convenienceBase = cls.isAC ? 20 : 10;
    else if (paymentMode === "WALLET") convenienceBase = 10;
    else convenienceBase = cls.isAC ? 30 : 15;
  }
  const convenienceGst = Math.round(convenienceBase * 0.18 * 100) / 100;
  const convenienceTotal = Math.round((convenienceBase + convenienceGst) * 100) / 100;

  const grandTotal =
    Math.round((ticketTotalWithGst + insuranceTotal + convenienceTotal) * 100) / 100;

  return {
    lines,
    totalPassengers: passengers.length,
    payingPassengers,
    infantCount,
    baseFareTotal,
    reservationTotal,
    superfastTotal,
    cateringTotal,
    dynamicTotal,
    tatkalTotal,
    ticketSubtotalBeforeGst,
    gstRatePct: cls.isAC ? 5 : 0,
    gstTotal,
    ticketTotalWithGst,
    insuranceOpted,
    insurancePerPassenger: DEMO_INSURANCE_PER_PAX,
    insuranceTotal,
    convenienceBase,
    convenienceGst,
    convenienceTotal,
    grandTotal,
  };
}

export interface BookedPassenger {
  name: string;
  age: number;
  gender: Gender;
  fareType: "FREE_INFANT" | "HALF_CHILD" | "FULL";
  requestedBerth: BerthPreference;
  status: string;
  coach: string;
  berthNo: string;
  berthType: string;
}

export interface DemoBookingReceipt {
  pnr: string;
  bookingId: string;
  bookedAt: string;
  trainNo: string;
  trainName: string;
  from: string;
  fromName: string;
  boardingCode: string;
  boardingName: string;
  to: string;
  toName: string;
  journeyDate: string;
  departTime12: string;
  arriveTime12: string;
  arriveDayOffset: number;
  travelClass: FullTravelClass;
  className: string;
  quota: string;
  mobile: string;
  email: string;
  paymentMode: PaymentMode;
  paymentRef: string;
  insuranceOpted: boolean;
  insurancePolicyNo?: string;
  fare: BookingFareSummary;
  passengers: BookedPassenger[];
}

function coachPrefix(cls: FullTravelClass): string {
  switch (cls) {
    case "2S":
      return "D";
    case "SL":
      return "S";
    case "3E":
      return "M";
    case "3A":
      return "B";
    case "2A":
      return "A";
    case "1A":
      return "H";
    case "CC":
      return "C";
    case "EC":
      return "E";
  }
}

export function createDemoBookingReceipt(opts: {
  train: TrainSearchEntry;
  cls: ClassFareDetail;
  journeyDate: string;
  boardingCode: string;
  boardingName: string;
  passengers: PassengerInput[];
  mobile: string;
  email: string;
  paymentMode: PaymentMode;
  paymentRef: string;
  insuranceOpted: boolean;
  fare: BookingFareSummary;
}): DemoBookingReceipt {
  const {
    train,
    cls,
    journeyDate,
    boardingCode,
    boardingName,
    passengers,
    mobile,
    email,
    paymentMode,
    paymentRef,
    insuranceOpted,
    fare,
  } = opts;

  const pnr = String(Math.floor(2000000000 + Math.random() * 7999999999));
  const bookingId = `DEMO${Date.now().toString().slice(-8)}`;
  const coach = `${coachPrefix(cls.code)}${1 + (Number(pnr.slice(-1)) % 4)}`;
  const startSeat = 12 + (Number(pnr.slice(-2)) % 42);

  const bookedPassengers: BookedPassenger[] = fare.lines.map((line, idx) => {
    const ageNum = typeof line.passenger.age === "number" ? line.passenger.age : 0;
    if (line.fareType === "FREE_INFANT") {
      return {
        name: line.passenger.name,
        age: ageNum,
        gender: line.passenger.gender,
        fareType: line.fareType,
        requestedBerth: line.passenger.berthPreference,
        status: "NOSB",
        coach: "—",
        berthNo: "No Berth",
        berthType: "Child < 5 (Free)",
      };
    }

    const berthCode =
      line.passenger.berthPreference === "NO_PREF"
        ? cls.code === "2S" || cls.code === "CC" || cls.code === "EC"
          ? "WS"
          : (["LB", "MB", "UB", "SL", "SU"][idx % 5] as BerthPreference)
        : line.passenger.berthPreference;

    const statusStr =
      !train.runsOnSelectedDate || cls.status === "CNF" || cls.status === "REGRET"
        ? "CNF"
        : cls.status === "RAC"
          ? `RAC ${(cls.count ?? 1) + idx}`
          : `WL ${(cls.count ?? 1) + idx}`;

    const isPending = statusStr.startsWith("WL");
    return {
      name: line.passenger.name,
      age: ageNum,
      gender: line.passenger.gender,
      fareType: line.fareType,
      requestedBerth: line.passenger.berthPreference,
      status: statusStr,
      coach: isPending ? "—" : coach,
      berthNo: isPending ? "Pending" : String(startSeat + idx),
      berthType: berthCode,
    };
  });

  return {
    pnr,
    bookingId,
    bookedAt: new Date().toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }),
    trainNo: train.trainNo,
    trainName: train.trainName,
    from: train.from,
    fromName: train.fromName,
    boardingCode,
    boardingName,
    to: train.to,
    toName: train.toName,
    journeyDate,
    departTime12: train.departTime12,
    arriveTime12: train.arriveTime12,
    arriveDayOffset: train.arriveDayOffset,
    travelClass: cls.code,
    className: cls.name,
    quota: train.quota,
    mobile,
    email,
    paymentMode,
    paymentRef: paymentRef.trim() || `UPI${pnr.slice(0, 6)}`,
    insuranceOpted,
    insurancePolicyNo: insuranceOpted ? `DEMO-INS-${pnr.slice(0, 7)}` : undefined,
    fare,
    passengers: bookedPassengers,
  };
}

export const SAVED_DEMO_PASSENGERS: Omit<PassengerInput, "id">[] = [
  {
    name: "Anurag Patel",
    age: 24,
    gender: "Male",
    berthPreference: "SL",
    childNeedsBerth: true,
    nationality: "India",
  },
  {
    name: "Priya Sharma",
    age: 28,
    gender: "Female",
    berthPreference: "LB",
    childNeedsBerth: true,
    nationality: "India",
  },
  {
    name: "Ramesh Patel",
    age: 62,
    gender: "Male",
    berthPreference: "LB",
    childNeedsBerth: true,
    nationality: "India",
  },
];

export const DEMO_BOOKINGS_STORAGE_KEY = "book_ticket_app_demo_bookings_v1";

export function fmtRupeesExact(amount: number): string {
  return `₹${amount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
