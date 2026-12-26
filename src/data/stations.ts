export interface Station {
  code: string;
  name: string;
  state?: string;
}

/* A pragmatic slice of the Indian Railways station universe — enough for the
   autocomplete to feel real, and covering every preset + mock junction. */
export const STATIONS: Station[] = [
  { code: "CSMT", name: "Mumbai CSMT", state: "Maharashtra" },
  { code: "BCT", name: "Mumbai Central", state: "Maharashtra" },
  { code: "LTT", name: "Lokmanya Tilak Terminus", state: "Maharashtra" },
  { code: "DR", name: "Dadar", state: "Maharashtra" },
  { code: "TNA", name: "Thane", state: "Maharashtra" },
  { code: "KYN", name: "Kalyan Jn", state: "Maharashtra" },
  { code: "NK", name: "Nashik Road", state: "Maharashtra" },
  { code: "BSL", name: "Bhusaval Jn", state: "Maharashtra" },
  { code: "JL", name: "Jalgaon Jn", state: "Maharashtra" },
  { code: "LNL", name: "Lonavala", state: "Maharashtra" },
  { code: "PUNE", name: "Pune Jn", state: "Maharashtra" },
  { code: "SVJT", name: "Shivajinagar", state: "Maharashtra" },
  { code: "MRJ", name: "Miraj Jn", state: "Maharashtra" },
  { code: "BPL", name: "Bhopal Jn", state: "Madhya Pradesh" },
  { code: "ET", name: "Itarsi Jn", state: "Madhya Pradesh" },
  { code: "HBD", name: "Hoshangabad", state: "Madhya Pradesh" },
  { code: "HD", name: "Harda", state: "Madhya Pradesh" },
  { code: "KNW", name: "Khandwa Jn", state: "Madhya Pradesh" },
  { code: "BPQ", name: "Balharshah Jn", state: "Maharashtra" },
  { code: "NGP", name: "Nagpur Jn", state: "Maharashtra" },
  { code: "BD", name: "Badnera Jn", state: "Maharashtra" },
  { code: "WR", name: "Wardha Jn", state: "Maharashtra" },
  { code: "G", name: "Gondia Jn", state: "Maharashtra" },
  { code: "PPI", name: "Pipariya", state: "Madhya Pradesh" },
  { code: "SGP", name: "Sohagpur", state: "Madhya Pradesh" },
  { code: "BRR", name: "Bankhedi", state: "Madhya Pradesh" },
  { code: "GDYA", name: "Gadarwara", state: "Madhya Pradesh" },
  { code: "KYE", name: "Kareli", state: "Madhya Pradesh" },
  { code: "NU", name: "Narsinghpur", state: "Madhya Pradesh" },
  { code: "SRID", name: "Shridham", state: "Madhya Pradesh" },
  { code: "MML", name: "Madan Mahal", state: "Madhya Pradesh" },
  { code: "JBP", name: "Jabalpur", state: "Madhya Pradesh" },
  { code: "MYR", name: "Maihar", state: "Madhya Pradesh" },
  { code: "REWA", name: "Rewa", state: "Madhya Pradesh" },
  { code: "RKMP", name: "Rani Kamalapati", state: "Madhya Pradesh" },
  { code: "INDB", name: "Indore Jn", state: "Madhya Pradesh" },
  { code: "UJN", name: "Ujjain Jn", state: "Madhya Pradesh" },
  { code: "SGO", name: "Saugor", state: "Madhya Pradesh" },
  { code: "DMO", name: "Damoh", state: "Madhya Pradesh" },
  { code: "STA", name: "Satna", state: "Madhya Pradesh" },
  { code: "KTE", name: "Katni", state: "Madhya Pradesh" },
  { code: "BINA", name: "Bina Jn", state: "Madhya Pradesh" },
  { code: "VLS", name: "Vidisha", state: "Madhya Pradesh" },
  { code: "MKP", name: "Manikpur Jn", state: "Uttar Pradesh" },
  { code: "PRYJ", name: "Prayagraj Jn", state: "Uttar Pradesh" },
  { code: "DDU", name: "Pt. DD Upadhyaya Jn", state: "Uttar Pradesh" },
  { code: "KOTA", name: "Kota Jn", state: "Rajasthan" },
  { code: "GAYA", name: "Gaya Jn", state: "Bihar" },
  { code: "APDJ", name: "Alipurduar Jn", state: "West Bengal" },
  { code: "NDLS", name: "New Delhi", state: "Delhi" },
  { code: "DLI", name: "Old Delhi Jn", state: "Delhi" },
  { code: "NZM", name: "Hazrat Nizamuddin", state: "Delhi" },
  { code: "AGC", name: "Agra Cantt", state: "Uttar Pradesh" },
  { code: "GWL", name: "Gwalior Jn", state: "Madhya Pradesh" },
  { code: "JHS", name: "Jhansi Jn", state: "Uttar Pradesh" },
  { code: "CNB", name: "Kanpur Central", state: "Uttar Pradesh" },
  { code: "LKO", name: "Lucknow Charbagh", state: "Uttar Pradesh" },
  { code: "ALD", name: "Prayagraj Jn", state: "Uttar Pradesh" },
  { code: "BSB", name: "Varanasi Jn", state: "Uttar Pradesh" },
  { code: "DDN", name: "Dehradun", state: "Uttarakhand" },
  { code: "HW", name: "Haridwar Jn", state: "Uttarakhand" },
  { code: "ASR", name: "Amritsar Jn", state: "Punjab" },
  { code: "JAT", name: "Jammu Tawi", state: "J&K" },
  { code: "SVDK", name: "Shri Mata Vaishno Devi Katra", state: "J&K" },
  { code: "FZR", name: "Firozpur Cantt", state: "Punjab" },
  { code: "LDH", name: "Ludhiana Jn", state: "Punjab" },
  { code: "UMB", name: "Ambala Cantt", state: "Haryana" },
  { code: "CDG", name: "Chandigarh", state: "Chandigarh" },
  { code: "JP", name: "Jaipur Jn", state: "Rajasthan" },
  { code: "AII", name: "Ajmer Jn", state: "Rajasthan" },
  { code: "JU", name: "Jodhpur Jn", state: "Rajasthan" },
  { code: "BKN", name: "Bikaner Jn", state: "Rajasthan" },
  { code: "ADI", name: "Ahmedabad Jn", state: "Gujarat" },
  { code: "BRC", name: "Vadodara Jn", state: "Gujarat" },
  { code: "ST", name: "Surat", state: "Gujarat" },
  { code: "BL", name: "Valsad", state: "Gujarat" },
  { code: "BVI", name: "Borivali", state: "Maharashtra" },
  { code: "MAS", name: "MGR Chennai Central", state: "Tamil Nadu" },
  { code: "MS", name: "Chennai Egmore", state: "Tamil Nadu" },
  { code: "CBE", name: "Coimbatore Jn", state: "Tamil Nadu" },
  { code: "MDU", name: "Madurai Jn", state: "Tamil Nadu" },
  { code: "SBC", name: "KSR Bengaluru City", state: "Karnataka" },
  { code: "YPR", name: "Yesvantpur Jn", state: "Karnataka" },
  { code: "MYS", name: "Mysuru Jn", state: "Karnataka" },
  { code: "UBL", name: "Hubballi Jn", state: "Karnataka" },
  { code: "SC", name: "Secunderabad Jn", state: "Telangana" },
  { code: "HYB", name: "Hyderabad Deccan", state: "Telangana" },
  { code: "KZJ", name: "Kazipet Jn", state: "Telangana" },
  { code: "BZA", name: "Vijayawada Jn", state: "Andhra Pradesh" },
  { code: "VSKP", name: "Visakhapatnam", state: "Andhra Pradesh" },
  { code: "BBS", name: "Bhubaneswar", state: "Odisha" },
  { code: "KUR", name: "Khurda Road Jn", state: "Odisha" },
  { code: "PURI", name: "Puri", state: "Odisha" },
  { code: "HWH", name: "Howrah Jn", state: "West Bengal" },
  { code: "SDAH", name: "Sealdah", state: "West Bengal" },
  { code: "NJP", name: "New Jalpaiguri", state: "West Bengal" },
  { code: "GHY", name: "Guwahati", state: "Assam" },
  { code: "PNBE", name: "Patna Jn", state: "Bihar" },
  { code: "DNR", name: "Danapur", state: "Bihar" },
  { code: "MFP", name: "Muzaffarpur Jn", state: "Bihar" },
  { code: "JYG", name: "Jaynagar", state: "Bihar" },
  { code: "DBG", name: "Darbhanga Jn", state: "Bihar" },
  { code: "RNC", name: "Ranchi Jn", state: "Jharkhand" },
  { code: "TATA", name: "Tatanagar Jn", state: "Jharkhand" },
  { code: "ASN", name: "Asansol Jn", state: "West Bengal" },
  { code: "DHN", name: "Dhanbad Jn", state: "Jharkhand" },
  { code: "GKP", name: "Gorakhpur Jn", state: "Uttar Pradesh" },
  { code: "KNE", name: "Kishanganj", state: "Bihar" },
];

const BY_CODE = new Map(STATIONS.map((s) => [s.code.toUpperCase(), s]));
const CURATED = new Set(STATIONS.map((s) => s.code.toUpperCase()));

export function stationByCode(code: string): Station | undefined {
  return BY_CODE.get(code.toUpperCase());
}

/* The full catalog (~9k stations) arrives from the backend at runtime via
   /api/stations; register it so every code→name lookup in the UI resolves. */
export function registerStations(list: Station[]): void {
  for (const s of list) {
    const key = s?.code?.toUpperCase();
    if (!key || BY_CODE.has(key)) continue;
    BY_CODE.set(key, s);
  }
}

/* Rank: exact code > code prefix > name word match > name substring.
   Ties keep catalog order, so curated major junctions come first. */
export function searchStations(query: string, limit = 7, list: Station[] = STATIONS): Station[] {
  const q = query.trim().toLowerCase();
  if (!q) return list.slice(0, limit);
  const scored: { s: Station; score: number; i: number }[] = [];
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    const code = s.code.toLowerCase();
    const name = s.name.toLowerCase();
    const wordMatch =
      name.startsWith(q) || name.includes(` ${q}`) || name.includes(`(${q}`);
    let score = -1;
    if (code === q) score = 0;
    else if (code.startsWith(q)) score = 1;
    else if (wordMatch) score = 2;
    else if (name.includes(q)) score = 3;
    if (score >= 0) scored.push({ s, score, i });
  }
  scored.sort(
    (a, b) =>
      a.score - b.score ||
      Number(CURATED.has(b.s.code.toUpperCase())) - Number(CURATED.has(a.s.code.toUpperCase())) ||
      a.i - b.i
  );
  return scored.slice(0, limit).map((x) => x.s);
}
