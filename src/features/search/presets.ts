export interface Preset {
  id: string;
  label: string;
  from: string;
  to: string;
  train?: string;
  tag?: string;
}

export const PRESETS: Preset[] = [
  { id: "bpl-csmt", label: "Bhopal \u2192 CSMT", from: "BPL", to: "CSMT" },
  { id: "et-csmt", label: "Itarsi \u2192 CSMT", from: "ET", to: "CSMT" },
  { id: "ngp-tna", label: "Nagpur \u2192 Thane", from: "NGP", to: "TNA" },
  { id: "pune-11077", label: "Pune \u2192 CSMT \u00b7 11077", from: "PUNE", to: "CSMT", train: "11077", tag: "no split" },
];
