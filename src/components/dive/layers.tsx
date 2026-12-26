import type { ReactNode, SVGProps } from "react";

/* ---------------------------------------------------------------------------
   Scroll-dive scene layers (train-themed re-imagining of the layered
   cut-out technique: one shared 16:9 frame, 2688 x 1520, all layers stacked
   at offset 0 form the finished picture).

   Scene narrative: a grand hill station at dusk -> an old masonry rail
   portal rises and frames a junction island where the same train waits as
   two legs -> the portal zooms into a tunnel mouth around the junction.

   All colors run through --dive-* CSS variables (light + dark in globals.css).
--------------------------------------------------------------------------- */

export const W = 2688;
export const H = 1520;

type LayerProps = SVGProps<SVGSVGElement>;

function LayerSvg({ children, ...rest }: LayerProps & { children?: ReactNode }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} fill="none" aria-hidden="true" focusable="false" {...rest}>
      {children}
    </svg>
  );
}

/* Shared stair geometry — people snap their feet onto these lines ---------- */

const STEP_N = 16;
const STEP_TOP = 760;
const STEP_BOT = 1520;
const HW_TOP = 464;
const HW_BOT = 744;
const CX = W / 2;

export function stepGeom(i: number) {
  const t = i / STEP_N;
  const y = STEP_TOP + (STEP_BOT - STEP_TOP) * Math.pow(t, 1.32);
  const hw = HW_TOP + (HW_BOT - HW_TOP) * t;
  return { y, hw, x0: CX - hw, x1: CX + hw };
}

/* Reusable bits -------------------------------------------------------------- */

function Person({ x, y, h, fill, head = "#20222a" }: { x: number; y: number; h: number; fill: string; head?: string }) {
  const w = h * 0.36;
  return (
    <g transform={`translate(${x} ${y})`}>
      <path
        d={`M ${-w / 2} 0 C ${-w / 2} ${-h * 0.62} ${-w * 0.42} ${-h * 0.78} 0 ${-h * 0.8} C ${w * 0.42} ${-h * 0.78} ${w / 2} ${-h * 0.62} ${w / 2} 0 Z`}
        fill={fill}
      />
      <circle cx={0} cy={-h * 0.9} r={h * 0.12} fill={head} />
      <path
        d={`M ${w / 2} ${-h * 0.02} C ${w / 2} ${-h * 0.6} ${w * 0.4} ${-h * 0.76} ${w * 0.12} ${-h * 0.79}`}
        stroke="var(--dive-paper)"
        strokeWidth={2.2}
        opacity={0.45}
        fill="none"
      />
    </g>
  );
}

function Pine({ x, base, h, s = 1 }: { x: number; base: number; h: number; s?: number }) {
  const w = h * 0.44 * s;
  const tiers = [0.52, 0.78, 1];
  return (
    <g transform={`translate(${x} ${base})`}>
      <rect x={-4 * s} y={-h * 0.2} width={8 * s} height={h * 0.2} fill="var(--dive-bough)" />
      {tiers.map((t, i) => {
        const ty = -h * t;
        const tw = w * t;
        return (
          <g key={i}>
            <path d={`M ${-tw} ${ty + h * 0.16} L 0 ${ty} L ${tw} ${ty + h * 0.16} Z`} fill="var(--dive-pine)" />
            <path d={`M ${-tw * 0.7} ${ty + h * 0.1} L 0 ${ty + h * 0.02} L 0 ${ty} L ${-tw} ${ty + h * 0.16} Z`} fill="var(--dive-bough)" opacity={0.35} />
            <path d={`M ${-tw} ${ty + h * 0.16} L ${-tw * 0.55} ${ty + h * 0.07} L ${-tw * 0.3} ${ty + h * 0.1}`} stroke="var(--dive-paper)" strokeWidth={2.4 * s} opacity={0.5} fill="none" />
          </g>
        );
      })}
      <circle cx={0} cy={-h} r={3 * s} fill="var(--dive-paper)" opacity={0.6} />
    </g>
  );
}

function Frond({ x, y, len, wid, rot, fill = "var(--dive-bough)" }: { x: number; y: number; len: number; wid: number; rot: number; fill?: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <path d={`M 0 0 Q ${wid * 0.5} ${-len * 0.45} ${wid} ${-len} Q ${wid * 0.35} ${-len * 0.4} 0 ${-len * 0.18} Z`} fill={fill} />
      <path d={`M ${wid * 0.9} ${-len * 0.92} Q ${wid * 0.4} ${-len * 0.5} ${wid * 0.16} ${-len * 0.28}`} stroke="var(--dive-paper)" strokeWidth={2} opacity={0.32} fill="none" />
    </g>
  );
}

function Lantern({ x, y, h }: { x: number; y: number; h: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-3} y={-h} width={6} height={h} fill="var(--dive-ink)" />
      <rect x={-11} y={-h - 24} width={22} height={26} rx={4} fill="var(--dive-ink)" />
      <circle cx={0} cy={-h - 11} r={19} fill="var(--dive-glow)" opacity={0.22} />
      <circle cx={0} cy={-h - 11} r={8} fill="var(--dive-glow)" />
      <rect x={-13} y={-h - 30} width={26} height={5} rx={2} fill="var(--dive-ink)" />
    </g>
  );
}

/* 1. SKY — opaque backdrop -------------------------------------------------- */

export function SkyLayer(props: LayerProps) {
  return (
    <LayerSvg {...props}>
      <defs>
        <linearGradient id="dv-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--dive-sky-1)" />
          <stop offset="0.55" stopColor="var(--dive-sky-2)" />
          <stop offset="0.78" stopColor="var(--dive-sky-3)" />
        </linearGradient>
        <linearGradient id="dv-sky-h" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--dive-sky-1)" stopOpacity="0.7" />
          <stop offset="1" stopColor="var(--dive-sky-1)" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="dv-sun" cx="0.5" cy="0.42" r="0.5">
          <stop offset="0" stopColor="var(--dive-glow)" stopOpacity="0.42" />
          <stop offset="0.55" stopColor="var(--dive-glow)" stopOpacity="0.14" />
          <stop offset="1" stopColor="var(--dive-glow)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill="url(#dv-sky)" />
      <rect width={W} height={H} fill="url(#dv-sun)" />
      {/* clouds */}
      <g fill="var(--dive-paper)">
        <ellipse cx={520} cy={330} rx={150} ry={30} opacity={0.5} />
        <ellipse cx={650} cy={308} rx={100} ry={22} opacity={0.42} />
        <ellipse cx={1810} cy={286} rx={160} ry={32} opacity={0.5} />
        <ellipse cx={1960} cy={318} rx={100} ry={20} opacity={0.4} />
        <ellipse cx={930} cy={228} rx={110} ry={20} opacity={0.35} />
        <ellipse cx={2340} cy={430} rx={120} ry={24} opacity={0.3} />
        <ellipse cx={380} cy={452} rx={110} ry={22} opacity={0.3} />
      </g>
      <circle cx={1344} cy={640} r={38} fill="var(--dive-paper)" opacity={0.7} />
      {/* distant ridgelines */}
      <path
        d="M0 856 C 240 800 460 828 720 792 C 980 758 1180 806 1420 780 C 1680 752 1900 800 2140 776 C 2360 756 2560 792 2688 780 L 2688 920 L 0 920 Z"
        fill="var(--dive-mist-1)"
      />
      <path
        d="M0 900 C 300 836 560 864 860 828 C 1140 796 1400 850 1680 820 C 1960 792 2260 840 2688 812 L 2688 1010 L 0 1010 Z"
        fill="var(--dive-mist-2)"
      />
      <path
        d="M0 950 C 380 906 700 934 1040 908 C 1380 884 1700 928 2040 902 C 2320 882 2540 912 2688 900 L 2688 1520 L 0 1520 Z"
        fill="var(--dive-mist-3)"
      />
      <rect x={0} y={690} width={W} height={80} fill="url(#dv-sky-h)" opacity={0.55} />
      <rect x={0} y={780} width={W} height={60} fill="url(#dv-sky-h)" opacity={0.35} />
      {/* birds */}
      <path d="M872 548 q 14 -12 28 0 q 14 -12 28 0" stroke="var(--dive-ink)" strokeWidth={3} opacity={0.35} />
      <path d="M1986 496 q 11 -9 22 0 q 11 -9 22 0" stroke="var(--dive-ink)" strokeWidth={3} opacity={0.28} />
      <path d="M1490 566 q 12 -10 24 0 q 12 -10 24 0" stroke="var(--dive-ink)" strokeWidth={3} opacity={0.3} />
      <path d="M580 470 q 10 -8 20 0 q 10 -8 20 0" stroke="var(--dive-ink)" strokeWidth={3} opacity={0.25} />
    </LayerSvg>
  );
}

/* 2. SIDE — station wings, bottoms at ~66% ---------------------------------- */

export function SideLayer(props: LayerProps) {
  const arch = (x: number, w: number, h: number, top: number, key: string) => (
    <g key={key}>
      <path
        d={`M${x} ${top + h} L${x} ${top + w * 0.46} Q${x} ${top} ${x + w / 2} ${top} Q${x + w} ${top} ${x + w} ${top + w * 0.46} L${x + w} ${top + h} Z`}
        fill="var(--dive-stone-2)"
        stroke="var(--dive-stone-3)"
        strokeWidth={3}
      />
      <path
        d={`M${x + 13} ${top + h} L${x + 13} ${top + w * 0.52} Q${x + 13} ${top + 24} ${x + w / 2} ${top + 24} Q${x + w - 13} ${top + 24} ${x + w - 13} ${top + w * 0.52} L${x + w - 13} ${top + h} Z`}
        fill="url(#dv-side-glow)"
      />
    </g>
  );
  return (
    <LayerSvg {...props}>
      <defs>
        <linearGradient id="dv-side-glow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--dive-rock-1)" stopOpacity="0.9" />
          <stop offset="1" stopColor="var(--dive-glow-deep)" stopOpacity="0.55" />
        </linearGradient>
      </defs>
      <g id="dv-side-wing">
        {/* outer tall wing hall */}
        <path d="M-8 568 L 476 560 L 484 660 L -8 664 Z" fill="var(--dive-roof)" />
        <path d="M-8 660 L 484 660 L 484 1006 L -8 1006 Z" fill="var(--dive-stone-2)" />
        <path d="M-8 664 L 484 664 L 484 676 L -8 676 Z" fill="var(--dive-roof-deep)" opacity={0.6} />
        {arch(52, 128, 208, 792, "a1")}
        {arch(212, 128, 208, 792, "a2")}
        <circle cx={352} cy={742} r={30} fill="var(--dive-glow)" fillOpacity={0.4} stroke="var(--dive-stone-3)" strokeWidth={3} />
        <circle cx={352} cy={742} r={17} fill="var(--dive-glow)" opacity={0.55} />
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={40 + i * 104} y={690} width={54} height={44} rx={6} fill="var(--dive-glow)" opacity={0.5} />
        ))}
        {/* lower long gallery */}
        <path d="M468 612 L 890 618 L 890 660 L 468 660 Z" fill="var(--dive-roof)" />
        <path d="M468 660 L 890 660 L 890 1006 L 468 1006 Z" fill="var(--dive-stone-1)" />
        {[0, 1, 2, 3].map((i) => arch(496 + i * 100, 84, 148, 806, `g${i}`))}
        {/* finials on tiny posts */}
        <rect x={468} y={566} width={8} height={16} fill="var(--dive-ink)" />
        <circle cx={472} cy={556} r={10} fill="var(--dive-glow)" />
        <rect x={880} y={610} width={8} height={14} fill="var(--dive-ink)" />
        <circle cx={884} cy={608} r={9} fill="var(--dive-glow)" />
        {/* terrace base */}
        <path d="M-8 962 L 890 962 L 890 1006 L -8 1006 Z" fill="var(--dive-stone-3)" />
        <path d="M-8 962 L 890 962" stroke="var(--dive-paper)" strokeWidth={7} opacity={0.55} />
      </g>
      <use href="#dv-side-wing" transform="translate(2688 0) scale(-1 1)" />
    </LayerSvg>
  );
}

/* 3. STAIRS — used three times (base + two depth bands) --------------------- */

export function StairsLayer({ sfx = "b", ...props }: LayerProps & { sfx?: string }) {
  const maskId = `dv-st-fade-${sfx}`;
  const gradId = `dv-st-fg-${sfx}`;
  const steps = Array.from({ length: STEP_N + 1 }, (_, i) => stepGeom(i));
  return (
    <LayerSvg {...props}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" />
        </linearGradient>
        <mask id={maskId}>
          <rect x={0} y={690} width={W} height={76} fill={`url(#${gradId})`} />
          <rect x={0} y={766} width={W} height={760} fill="#fff" />
        </mask>
      </defs>
      <g mask={`url(#${maskId})`}>
        {/* ground field (below the wing bases so the colonnades stay crisp) */}
        <rect x={0} y={1000} width={W} height={520} fill="var(--dive-stone-2)" opacity={0.55} />
        {/* retaining walls flanking the stair */}
        {[0, 1].map((side) => {
          const sgn = side === 0 ? 1 : -1;
          const p0 = steps[0];
          const pN = steps[STEP_N];
          const x0 = sgn === 1 ? p0.x0 : p0.x1;
          const xN = sgn === 1 ? pN.x0 : pN.x1;
          const inner0 = sgn === 1 ? p0.x0 + 74 : p0.x1 - 74;
          const innerN = sgn === 1 ? pN.x0 + 74 : pN.x1 - 74;
          return (
            <g key={side}>
              <path d={`M ${x0 - 40 * sgn} 760 L ${xN - 40 * sgn} 1520 L ${innerN} 1520 L ${inner0} 760 Z`} fill="var(--dive-stone-3)" />
              <path d={`M ${x0 - 40 * sgn} 760 L ${xN - 40 * sgn} 1520`} stroke="var(--dive-paper)" strokeWidth={8} opacity={0.5} />
              {/* balustrade rail */}
              <path d={`M ${inner0} 760 L ${innerN} 1520`} stroke="var(--dive-stone-1)" strokeWidth={14} />
              <path d={`M ${inner0} 760 L ${innerN} 1520`} stroke="var(--dive-paper)" strokeWidth={4} opacity={0.4} />
            </g>
          );
        })}
        {/* steps */}
        {steps.slice(0, -1).map((s, i) => {
          const n = steps[i + 1];
          return (
            <g key={i}>
              <path
                d={`M ${s.x0} ${s.y} L ${s.x1} ${s.y} L ${n.x1} ${n.y} L ${n.x0} ${n.y} Z`}
                fill={i % 2 === 0 ? "var(--dive-stone-1)" : "var(--dive-stone-2)"}
              />
              <path d={`M ${s.x0} ${s.y} L ${s.x1} ${s.y}`} stroke="var(--dive-paper)" strokeWidth={4.5} opacity={0.5} />
            </g>
          );
        })}
        {/* wall lamps */}
        {[3, 7, 11, 15].map((i) => {
          const s = steps[i];
          return (
            <g key={i}>
              <Lantern x={s.x0 - 62} y={s.y} h={86 + i * 5} />
              <Lantern x={s.x1 + 62} y={s.y} h={86 + i * 5} />
            </g>
          );
        })}
        {/* terrace lamps on the outer field */}
        {[2, 6, 10, 14].map((i) => {
          const s = steps[i];
          return (
            <g key={`t${i}`}>
              <Lantern x={s.x0 - 300} y={s.y + 30} h={70 + i * 4} />
              <Lantern x={s.x1 + 300} y={s.y + 30} h={70 + i * 4} />
            </g>
          );
        })}
      </g>
    </LayerSvg>
  );
}

/* 4. HALL — the main station hall with three masters at the door ------------ */

export function HallLayer(props: LayerProps) {
  const colXs = [1000, 1168, 1336, 1504, 1672];
  return (
    <LayerSvg {...props}>
      <defs>
        <linearGradient id="dv-hall-door" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--dive-rock-1)" />
          <stop offset="1" stopColor="var(--dive-glow-deep)" stopOpacity="0.6" />
        </linearGradient>
        <radialGradient id="dv-hall-spill" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="var(--dive-glow)" stopOpacity="0.35" />
          <stop offset="1" stopColor="var(--dive-glow)" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* plinth steps (hall's own, down to ~67.5%) */}
      {[
        { y: 1006, x0: 1024, x1: 1664 },
        { y: 1022, x0: 996, x1: 1692 },
        { y: 1040, x0: 968, x1: 1720 },
      ].map((t, i) => (
        <g key={i}>
          <rect x={t.x0} y={t.y} width={t.x1 - t.x0} height={18} fill={i % 2 ? "var(--dive-stone-2)" : "var(--dive-stone-1)"} />
          <rect x={t.x0} y={t.y} width={t.x1 - t.x0} height={4} fill="var(--dive-paper)" opacity={0.45} />
        </g>
      ))}
      {/* porch colonnade */}
      <rect x={964} y={838} width={760} height={168} fill="var(--dive-stone-1)" />
      {/* arch openings between columns */}
      {[0, 1, 2, 3].map((i) => {
        const x = 1032 + i * 160;
        const isDoor = i === 1 || i === 2;
        return (
          <path
            key={i}
            d={`M${x} 1003 L${x} 902 Q${x} 872 ${x + 62} 872 Q${x + 124} 872 ${x + 124} 902 L${x + 124} 1003 Z`}
            fill={isDoor ? "var(--dive-rock-1)" : "url(#dv-hall-door)"}
          />
        );
      })}
      {/* the three masters at the door (standing inside the doorways) */}
      <Person x={1254} y={1000} h={50} fill="#254457" />
      <Person x={1344} y={1004} h={44} fill="#6e3140" />
      <Person x={1414} y={1000} h={52} fill="#93704a" />
      {/* columns over the openings */}
      {colXs.map((x) => (
        <g key={x}>
          <rect x={x - 13} y={846} width={26} height={157} fill="var(--dive-stone-1)" stroke="var(--dive-stone-3)" strokeWidth={2} />
          <rect x={x - 19} y={838} width={38} height={12} fill="var(--dive-stone-3)" />
        </g>
      ))}
      {/* entablature + clock */}
      <rect x={952} y={812} width={784} height={28} fill="var(--dive-stone-1)" />
      <rect x={952} y={834} width={784} height={6} fill="var(--dive-roof-deep)" />
      <circle cx={1344} cy={826} r={26} fill="var(--dive-paper)" stroke="var(--dive-ink)" strokeWidth={3} />
      <path d="M 1344 826 L 1344 812 M 1344 826 L 1354 830" stroke="var(--dive-ink)" strokeWidth={2.6} strokeLinecap="round" />
      {/* lower sweeping roof */}
      <path
        d="M 872 838 C 980 764 1120 738 1344 734 C 1568 738 1708 764 1816 838 L 1816 852 C 1700 800 1560 778 1344 774 C 1128 778 988 800 872 852 Z"
        fill="var(--dive-roof)"
      />
      <path d="M 872 838 C 980 764 1120 738 1344 734 C 1568 738 1708 764 1816 838" stroke="var(--dive-roof-deep)" strokeWidth={6} fill="none" />
      {/* upper roof tier */}
      <path
        d="M 1010 738 C 1080 686 1180 664 1344 660 C 1508 664 1608 686 1678 738 L 1678 750 C 1590 716 1490 700 1344 698 C 1198 700 1098 716 1010 750 Z"
        fill="var(--dive-roof)"
      />
      <path d="M 1010 738 C 1080 686 1180 664 1344 660 C 1508 664 1608 686 1678 738" stroke="var(--dive-roof-deep)" strokeWidth={6} fill="none" />
      {/* tile ridges */}
      {[1160, 1344, 1528].map((x) => (
        <path key={x} d={`M ${x} 662 C ${x + 4} 700 ${x + 8} 740 ${x + 12} 778`} stroke="var(--dive-roof-deep)" strokeWidth={3} opacity={0.7} fill="none" />
      ))}
      {/* finials */}
      <circle cx={1344} cy={652} r={11} fill="var(--dive-glow)" />
      <path d="M 1344 620 L 1338 652 L 1350 652 Z" fill="var(--dive-glow)" />
      <circle cx={876} cy={834} r={9} fill="var(--dive-glow)" />
      <circle cx={1812} cy={834} r={9} fill="var(--dive-glow)" />
      <circle cx={1006} cy={734} r={8} fill="var(--dive-glow)" />
      <circle cx={1682} cy={734} r={8} fill="var(--dive-glow)" />
      {/* warm light spill onto the top steps */}
      <ellipse cx={1344} cy={1006} rx={300} ry={30} fill="url(#dv-hall-spill)" />
    </LayerSvg>
  );
}

/* 5. PEOPLE — passengers on the big stairs (banded copies) ------------------ */

const NAVY = "#24435c";
const SLATE = "#56636e";
const WINE = "#6e2f3a";
const TAN = "#a8814f";

export function PeopleLayer(props: LayerProps) {
  return (
    <LayerSvg {...props}>
      {/* band-2 riders (mask keeps the 66.8-72% strip; heads clear of the feather) */}
      <Person x={1122} y={1086} h={52} fill={NAVY} />
      <Person x={1342} y={1086} h={56} fill={WINE} />
      <Person x={1578} y={1086} h={50} fill={SLATE} />
      {/* band-3 riders (mask keeps everything below 72%; feet clear the arch band at B) */}
      <Person x={760} y={1195} h={94} fill={NAVY} />
      <g transform="translate(985 1220)">
        <Person x={0} y={0} h={104} fill={TAN} />
        <rect x={22} y={-34} width={34} height={34} rx={5} fill="var(--dive-ink)" />
        <path d="M 28 -34 L 28 -44 M 50 -34 L 50 -44" stroke="var(--dive-ink)" strokeWidth={4} />
      </g>
      <Person x={1210} y={1195} h={88} fill={SLATE} />
      <Person x={1462} y={1220} h={110} fill={WINE} />
      <Person x={1508} y={1220} h={62} fill={TAN} />
      <Person x={1700} y={1220} h={102} fill={NAVY} />
      <Person x={1930} y={1195} h={90} fill={SLATE} />
    </LayerSvg>
  );
}

/* 6. LARCH — tall catenary masts hugging the edges (two halves) ------------- */

export function LarchLayer(props: LayerProps) {
  const braces: ReactNode[] = [];
  for (let y = 180; y < 1450; y += 120) {
    const xL = 288 + (8 * (1520 - y)) / 1456;
    const xR = 312 - (8 * (1520 - y)) / 1456;
    const xL2 = 288 + (8 * (1520 - y - 60)) / 1456;
    const xR2 = 312 - (8 * (1520 - y - 60)) / 1456;
    braces.push(
      <g key={y}>
        <path d={`M ${xL} ${y} L ${xR2} ${y + 60}`} stroke="var(--dive-ink)" strokeWidth={4} />
        <path d={`M ${xR} ${y} L ${xL2} ${y + 60}`} stroke="var(--dive-ink)" strokeWidth={4} />
      </g>
    );
  }
  return (
    <LayerSvg {...props}>
      <g id="dv-larch-mast">
        <path d="M 288 1520 L 296 72" stroke="var(--dive-ink)" strokeWidth={10} />
        <path d="M 312 1520 L 304 72" stroke="var(--dive-ink)" strokeWidth={6} />
        {braces}
        {[120, 208, 296].map((y) => (
          <g key={y}>
            <rect x={188} y={y} width={224} height={10} rx={4} fill="var(--dive-ink)" />
            <circle cx={194} cy={y + 20} r={8} fill="var(--dive-roof)" />
            <circle cx={406} cy={y + 20} r={8} fill="var(--dive-roof)" />
            <path d={`M 194 ${y + 20} L 296 ${y + 10} M 406 ${y + 20} L 304 ${y + 10}`} stroke="var(--dive-ink)" strokeWidth={4} />
          </g>
        ))}
        {/* signal head */}
        <rect x={282} y={58} width={36} height={64} rx={7} fill="var(--dive-ink)" />
        <circle cx={300} cy={80} r={11} fill="var(--dive-glow)" />
        <circle cx={300} cy={102} r={11} fill="var(--dive-flag-c)" opacity={0.85} />
        <rect x={296} y={40} width={8} height={20} fill="var(--dive-ink)" />
        {/* catenary wires sweeping toward the centre */}
        <path d="M 300 130 C 660 244 1020 302 1344 330" stroke="var(--dive-ink)" strokeWidth={5} opacity={0.9} />
        <path d="M 300 208 C 640 300 980 348 1344 372" stroke="var(--dive-ink)" strokeWidth={4} opacity={0.7} />
        {/* frost highlights */}
        <path d="M 286 1520 L 293 80" stroke="var(--dive-paper)" strokeWidth={2.4} opacity={0.4} />
      </g>
      <use href="#dv-larch-mast" transform="translate(2688 0) scale(-1 1)" />
    </LayerSvg>
  );
}

/* 7. PAV — stacked signal pavilions flanking the stairs ---------------------- */

export function PavLayer(props: LayerProps) {
  return (
    <LayerSvg {...props}>
      <defs>
        <linearGradient id="dv-pav-glow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--dive-rock-1)" />
          <stop offset="1" stopColor="var(--dive-glow-deep)" stopOpacity="0.5" />
        </linearGradient>
      </defs>
      <g id="dv-pav-tower">
        {/* base block */}
        <rect x={700} y={850} width={160} height={160} fill="var(--dive-stone-1)" stroke="var(--dive-stone-3)" strokeWidth={3} />
        <path d="M 752 1010 L 752 946 Q 752 932 766 932 Q 780 932 780 946 L 780 1010 Z" fill="url(#dv-pav-glow)" />
        <rect x={700} y={850} width={160} height={10} fill="var(--dive-stone-3)" />
        {/* tier 2 */}
        <rect x={716} y={726} width={128} height={124} fill="var(--dive-stone-1)" stroke="var(--dive-stone-3)" strokeWidth={3} />
        <circle cx={780} cy={782} r={15} fill="var(--dive-flag-c)" stroke="var(--dive-ink)" strokeWidth={4} />
        <rect x={730} y={742} width={18} height={26} rx={4} fill="var(--dive-glow)" opacity={0.6} />
        <rect x={812} y={742} width={18} height={26} rx={4} fill="var(--dive-glow)" opacity={0.6} />
        <path d="M 694 728 L 780 676 L 866 728 Z" fill="var(--dive-roof)" />
        <circle cx={780} cy={670} r={9} fill="var(--dive-glow)" />
        {/* tier 3 */}
        <rect x={730} y={592} width={100} height={84} fill="var(--dive-stone-1)" stroke="var(--dive-stone-3)" strokeWidth={3} />
        <circle cx={780} cy={634} r={12} fill="var(--dive-glow)" stroke="var(--dive-ink)" strokeWidth={4} />
        <path d="M 710 594 L 780 550 L 850 594 Z" fill="var(--dive-roof)" />
        <circle cx={780} cy={545} r={8} fill="var(--dive-glow)" />
        {/* top mast + lamp */}
        <rect x={775} y={470} width={8} height={82} fill="var(--dive-ink)" />
        <circle cx={779} cy={464} r={9} fill="var(--dive-glow)" />
        <circle cx={779} cy={464} r={17} fill="var(--dive-glow)" opacity={0.25} />
        {/* snow caps */}
        <path d="M 694 728 L 780 676 L 866 728" stroke="var(--dive-paper)" strokeWidth={5} opacity={0.4} fill="none" />
        <path d="M 710 594 L 780 550 L 850 594" stroke="var(--dive-paper)" strokeWidth={5} opacity={0.4} fill="none" />
      </g>
      <use href="#dv-pav-tower" transform="translate(2688 0) scale(-1 1)" />
    </LayerSvg>
  );
}

/* 8. MID — snowy pine clusters + warehouse, mid depth (two halves) ---------- */

export function MidLayer(props: LayerProps) {
  return (
    <LayerSvg {...props}>
      <g id="dv-mid-cluster">
        {/* small warehouse with warm windows */}
        <rect x={96} y={896} width={330} height={112} fill="var(--dive-stone-2)" />
        <path d="M 84 898 L 262 856 L 440 898 Z" fill="var(--dive-roof)" opacity={0.9} />
        {[0, 1, 2].map((i) => (
          <rect key={i} x={132 + i * 88} y={930} width={54} height={40} rx={5} fill="var(--dive-glow)" opacity={0.55} />
        ))}
        {/* pine cluster */}
        <Pine x={470} base={1004} h={250} />
        <Pine x={560} base={1008} h={210} s={0.9} />
        <Pine x={390} base={1002} h={185} s={0.8} />
        <Pine x={634} base={1010} h={160} s={0.7} />
        {/* low wall */}
        <rect x={0} y={1004} width={660} height={16} fill="var(--dive-stone-3)" />
        <rect x={0} y={1004} width={660} height={5} fill="var(--dive-paper)" opacity={0.4} />
      </g>
      <use href="#dv-mid-cluster" transform="translate(2688 0) scale(-1 1)" />
    </LayerSvg>
  );
}

/* 9. NEAR — big foreground boughs framing the sides (two halves) ------------ */

export function NearLayer(props: LayerProps) {
  return (
    <LayerSvg {...props}>
      <g id="dv-near-bough">
        {/* sweeping side bough, full height */}
        <Frond x={-20} y={540} len={340} wid={190} rot={34} />
        <Frond x={30} y={640} len={470} wid={240} rot={58} />
        <Frond x={-40} y={400} len={420} wid={220} rot={42} />
        <Frond x={-60} y={190} len={380} wid={200} rot={26} />
        <Frond x={0} y={300} len={300} wid={170} rot={18} />
        <Frond x={60} y={900} len={400} wid={230} rot={74} />
        <Frond x={30} y={1180} len={360} wid={220} rot={88} />
        <Frond x={150} y={770} len={330} wid={180} rot={52} fill="var(--dive-pine)" />
        <Frond x={90} y={1010} len={300} wid={170} rot={68} fill="var(--dive-pine)" />
        <Frond x={210} y={880} len={260} wid={150} rot={60} fill="var(--dive-pine)" />
        {/* bottom corner tuft */}
        <Frond x={60} y={1460} len={330} wid={200} rot={82} />
        <Frond x={230} y={1500} len={300} wid={190} rot={90} />
        <Frond x={420} y={1520} len={260} wid={180} rot={98} />
        <Frond x={120} y={1520} len={280} wid={190} rot={86} />
        <Frond x={320} y={1440} len={230} wid={150} rot={94} fill="var(--dive-pine)" />
      </g>
      <use href="#dv-near-bough" transform="translate(2688 0) scale(-1 1)" />
    </LayerSvg>
  );
}

/* 10. LAKE — the junction interior (opaque, inside .cave-in) ---------------- */

function Coach({ x, y, w, h, body, roof }: { x: number; y: number; w: number; h: number; body: string; roof: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={0} y={0} width={w} height={h} rx={12} fill={body} />
      <rect x={6} y={-8} width={w - 12} height={12} rx={5} fill={roof} />
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={14 + i * (w / 4.35)} y={16} width={w / 7} height={h * 0.3} rx={5} fill="var(--dive-glow)" opacity={0.85} />
      ))}
      <rect x={w * 0.62} y={12} width={26} height={h - 16} rx={4} fill={roof} opacity={0.55} />
      <rect x={0} y={h - 10} width={w} height={8} fill={roof} opacity={0.7} />
      <circle cx={w * 0.22} cy={h + 10} r={13} fill="var(--dive-ink)" />
      <circle cx={w * 0.74} cy={h + 10} r={13} fill="var(--dive-ink)" />
      <rect x={2} y={2} width={w - 4} height={5} rx={2} fill="var(--dive-paper)" opacity={0.25} />
    </g>
  );
}

export function LakeLayer(props: LayerProps) {
  return (
    <LayerSvg {...props}>
      <defs>
        <linearGradient id="dv-lake-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--dive-sky-2)" />
          <stop offset="0.42" stopColor="var(--dive-mist-1)" />
          <stop offset="1" stopColor="var(--dive-ice)" />
        </linearGradient>
        <linearGradient id="dv-lake-ice" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--dive-ice)" />
          <stop offset="0.55" stopColor="var(--dive-mist-2)" />
          <stop offset="1" stopColor="var(--dive-stone-3)" />
        </linearGradient>
        <linearGradient id="dv-lake-shadow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--dive-rock-1)" stopOpacity="0" />
          <stop offset="1" stopColor="var(--dive-rock-1)" stopOpacity="0.6" />
        </linearGradient>
        <radialGradient id="dv-lake-veil" cx="0.5" cy="0.4" r="0.6">
          <stop offset="0" stopColor="var(--dive-glow)" stopOpacity="0.2" />
          <stop offset="1" stopColor="var(--dive-glow)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="dv-lake-mist" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--dive-paper)" stopOpacity="0" />
          <stop offset="0.5" stopColor="var(--dive-paper)" stopOpacity="0.22" />
          <stop offset="1" stopColor="var(--dive-paper)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill="url(#dv-lake-sky)" />
      {/* far ridges */}
      <path d="M0 560 C 340 500 640 540 980 512 C 1320 486 1640 530 1980 506 C 2280 486 2520 516 2688 504 L 2688 700 L 0 700 Z" fill="var(--dive-mist-2)" opacity={0.9} />
      <path d="M0 640 C 400 592 760 626 1120 600 C 1480 576 1840 616 2200 592 C 2440 576 2600 600 2688 592 L 2688 740 L 0 740 Z" fill="var(--dive-mist-3)" opacity={0.85} />
      <rect width={W} height={H} fill="url(#dv-lake-veil)" />
      {/* frozen field */}
      <rect x={0} y={700} width={W} height={820} fill="url(#dv-lake-ice)" />
      {/* sheen streaks */}
      <path d="M 260 850 L 940 1520" stroke="var(--dive-paper)" strokeWidth={26} opacity={0.12} />
      <path d="M 1620 820 L 2280 1480" stroke="var(--dive-paper)" strokeWidth={18} opacity={0.1} />
      <path d="M 980 800 L 1520 1260" stroke="var(--dive-paper)" strokeWidth={12} opacity={0.08} />
      {/* cracks */}
      <path d="M 540 980 L 660 1050 L 720 1160 M 660 1050 L 790 1090" stroke="var(--dive-stone-3)" strokeWidth={3} opacity={0.4} />
      <path d="M 2010 940 L 1900 1040 L 1860 1150 M 1900 1040 L 1780 1085" stroke="var(--dive-stone-3)" strokeWidth={3} opacity={0.4} />
      {/* mist bands across the interior (soft, no rect edges) */}
      <rect x={0} y={720} width={W} height={170} fill="url(#dv-lake-mist)" />
      <rect x={0} y={840} width={W} height={120} fill="url(#dv-lake-mist)" opacity={0.6} />
      {/* reflections (long, faint, mirrored about the island base y=1074) */}
      <g transform="translate(0 3115) scale(1 -1.9)" opacity={0.2}>
        <rect x={1250} y={846} width={34} height={158} fill="var(--dive-roof)" />
        <rect x={1404} y={846} width={34} height={158} fill="var(--dive-roof)" />
        <rect x={1160} y={816} width={368} height={44} rx={10} fill="var(--dive-roof-deep)" />
        {[0, 1, 2].map((i) => (
          <rect key={`rl${i}`} x={664 + i * 186} y={940} width={172} height={104} rx={12} fill="var(--dive-roof)" />
        ))}
        {[0, 1, 2].map((i) => (
          <rect key={`rr${i}`} x={1484 + i * 186} y={940} width={172} height={104} rx={12} fill="var(--dive-ink)" />
        ))}
      </g>
      {/* rails converging under the island */}
      {[
        { a: [300, 1520], b: [1240, 1064] },
        { a: [352, 1520], b: [1262, 1064] },
        { a: [2388, 1520], b: [1448, 1064] },
        { a: [2336, 1520], b: [1426, 1064] },
      ].map((r, i) => (
        <path key={i} d={`M ${r.a[0]} ${r.a[1]} L ${r.b[0]} ${r.b[1]}`} stroke="var(--dive-ink)" strokeWidth={6} opacity={0.85} />
      ))}
      {/* island platform */}
      <path d="M 1010 1000 L 1678 1000 L 1646 1074 L 1042 1074 Z" fill="var(--dive-stone-2)" />
      <rect x={1010} y={988} width={668} height={16} rx={6} fill="var(--dive-stone-1)" />
      <rect x={1010} y={988} width={668} height={6} fill="var(--dive-paper)" opacity={0.6} />
      {/* the gate: bracket signal gantry (torii of the railway) */}
      <rect x={1236} y={846} width={34} height={158} fill="var(--dive-roof)" />
      <rect x={1418} y={846} width={34} height={158} fill="var(--dive-roof)" />
      <rect x={1218} y={816} width={70} height={26} rx={6} fill="var(--dive-roof-deep)" />
      <rect x={1400} y={816} width={70} height={26} rx={6} fill="var(--dive-roof-deep)" />
      <rect x={1160} y={860} width={368} height={44} rx={10} fill="var(--dive-roof-deep)" />
      <rect x={1160} y={896} width={368} height={10} fill="var(--dive-glow)" opacity={0.8} />
      <rect x={1180} y={916} width={328} height={18} rx={7} fill="var(--dive-roof)" />
      <circle cx={1268} cy={958} r={30} fill="var(--dive-glow)" opacity={0.32} />
      <circle cx={1268} cy={958} r={13} fill="var(--dive-glow)" />
      <circle cx={1420} cy={958} r={30} fill="var(--dive-glow)" opacity={0.32} />
      <circle cx={1420} cy={958} r={13} fill="var(--dive-glow)" />
      <rect x={1290} y={928} width={108} height={52} rx={7} fill="var(--dive-paper)" opacity={0.92} />
      <path d="M 1304 942 L 1384 942 M 1304 956 L 1376 956 M 1304 970 L 1360 970" stroke="var(--dive-ink)" strokeWidth={4} />
      {/* the two trains: leg 1 and leg 2, facing each other across the gate */}
      {[0, 1, 2].map((i) => (
        <Coach key={`tl${i}`} x={664 + i * 186} y={940} w={172} h={104} body="var(--dive-roof)" roof="var(--dive-ink)" />
      ))}
      {[0, 1, 2].map((i) => (
        <Coach key={`tr${i}`} x={1484 + i * 186} y={940} w={172} h={104} body="var(--dive-ink)" roof="var(--dive-rock-3)" />
      ))}
      {/* stub tracks grounding the trains */}
      {[660, 1484].map((x0) => (
        <g key={x0}>
          <path d={`M ${x0} 1068 L ${x0 + 540} 1068`} stroke="var(--dive-ink)" strokeWidth={7} opacity={0.9} />
          <path d={`M ${x0 - 6} 1094 L ${x0 + 548} 1094`} stroke="var(--dive-ink)" strokeWidth={5} opacity={0.6} />
          {Array.from({ length: 9 }, (_, k) => (
            <path key={k} d={`M ${x0 + 18 + k * 60} 1062 L ${x0 + 10 + k * 60} 1098`} stroke="var(--dive-stone-3)" strokeWidth={7} opacity={0.7} />
          ))}
        </g>
      ))}
      {/* lower shadow — the mouth of the tunnel goes dark toward the viewer */}
      <rect x={0} y={1100} width={W} height={420} fill="url(#dv-lake-shadow)" />
      {/* snowfall (kept below the ceiling line) */}
      {Array.from({ length: 42 }, (_, i) => (
        <circle
          key={i}
          cx={((i * 631) % 2688) + ((i % 3) * 17)}
          cy={300 + ((i * 397) % 480) + (i % 5) * 18}
          r={2 + (i % 3)}
          fill="var(--dive-paper)"
          opacity={0.35 + (i % 4) * 0.1}
        />
      ))}
    </LayerSvg>
  );
}

/* 11. WALLS — tunnel rock walls (inside .cave, pinned) ---------------------- */

export function WallsLayer(props: LayerProps) {
  return (
    <LayerSvg {...props}>
      <g id="dv-wall-side">
        <path
          d="M 0 0 L 0 1520 L 700 1520 C 660 1420 630 1360 580 1180 C 556 1120 626 1060 640 940 C 652 880 560 820 520 700 C 500 640 576 600 580 460 C 590 400 480 360 500 250 C 506 218 428 168 420 140 L 0 210 Z"
          fill="var(--dive-rock-1)"
        />
        {/* strata + facets */}
        <path d="M 0 320 C 160 300 320 330 470 300" stroke="var(--dive-rock-3)" strokeWidth={10} opacity={0.6} fill="none" />
        <path d="M 0 700 C 200 660 360 700 540 660" stroke="var(--dive-rock-3)" strokeWidth={12} opacity={0.5} fill="none" />
        <path d="M 0 1120 C 220 1080 420 1120 620 1080" stroke="var(--dive-rock-3)" strokeWidth={14} opacity={0.5} fill="none" />
        <path d="M 0 1380 C 180 1340 380 1380 560 1340" stroke="var(--dive-rock-3)" strokeWidth={12} opacity={0.45} fill="none" />
        <path d="M 40 480 L 150 540 L 110 640 L 20 600 Z" fill="var(--dive-rock-3)" opacity={0.4} />
        <path d="M 120 860 L 230 910 L 200 1010 L 90 970 Z" fill="var(--dive-rock-3)" opacity={0.35} />
        <path d="M 50 1180 L 150 1230 L 120 1330 L 20 1290 Z" fill="var(--dive-rock-3)" opacity={0.4} />
        <path d="M 60 500 L 180 560 L 140 660" stroke="var(--dive-roof)" strokeWidth={4} opacity={0.35} />
        <circle cx={230} cy={1000} r={5} fill="var(--dive-roof)" opacity={0.35} />
        <circle cx={430} cy={660} r={4} fill="var(--dive-roof)" opacity={0.3} />
        {/* distant trackside lamp on a post in the wall recess */}
        <rect x={296} y={1246} width={8} height={44} fill="var(--dive-ink)" />
        <rect x={288} y={1240} width={24} height={18} rx={4} fill="var(--dive-ink)" />
        <circle cx={300} cy={1249} r={6} fill="var(--dive-glow)" opacity={0.7} />
        <circle cx={300} cy={1249} r={13} fill="var(--dive-glow)" opacity={0.16} />
      </g>
      <use href="#dv-wall-side" transform="translate(2688 0) scale(-1 1)" />
      {/* rocky ceiling with hanging teeth */}
      <path
        d="M 0 0 L 2688 0 L 2688 150 C 2500 190 2380 120 2260 170 C 2120 220 2020 140 1880 190 C 1740 240 1620 160 1480 200 C 1340 240 1220 170 1080 205 C 940 240 820 160 680 195 C 540 230 420 150 300 190 C 180 225 90 165 0 205 Z"
        fill="var(--dive-rock-2)"
      />
      <path
        d="M 0 0 L 2688 0 L 2688 60 C 2500 100 2340 60 2180 100 C 2000 145 1860 80 1700 120 C 1540 160 1380 90 1220 125 C 1060 160 900 95 740 130 C 580 165 420 100 280 135 C 150 165 80 130 0 150 Z"
        fill="var(--dive-rock-1)"
        opacity={0.65}
      />
      {/* second teeth row */}
      <path
        d="M 0 0 L 2688 0 L 2688 210 C 2560 240 2440 190 2300 226 C 2160 258 2020 200 1880 236 C 1720 274 1580 210 1440 244 C 1300 276 1160 214 1020 246 C 880 276 740 216 600 246 C 460 274 300 220 160 250 C 80 266 40 246 0 258 Z"
        fill="var(--dive-rock-3)"
        opacity={0.35}
      />
      {/* soft transition strokes along the inner wall edge */}
      <path
        d="M 700 1520 C 660 1420 630 1360 580 1180 C 556 1120 626 1060 640 940 C 652 880 560 820 520 700 C 500 640 576 600 580 460 C 590 400 480 360 500 250 C 506 218 428 168 420 140"
        stroke="var(--dive-rock-1)"
        strokeWidth={70}
        opacity={0.45}
        fill="none"
      />
      <path
        d="M 700 1520 C 660 1420 630 1360 580 1180 C 556 1120 626 1060 640 940 C 652 880 560 820 520 700 C 500 640 576 600 580 460 C 590 400 480 360 500 250 C 506 218 428 168 420 140"
        stroke="var(--dive-rock-1)"
        strokeWidth={130}
        opacity={0.22}
        fill="none"
      />
      {/* hanging icicles */}
      {[380, 560, 760, 980, 1180, 1420, 1640, 1860, 2060, 2260].map((x, i) => (
        <path key={x} d={`M ${x} ${196 + (i % 3) * 24} L ${x + 14} ${268 + (i % 3) * 34} L ${x + 28} ${196 + (i % 3) * 24} Z`} fill="var(--dive-ice)" opacity={0.55} />
      ))}
      {/* corner spikes */}
      <path d="M 60 0 L 96 130 L 130 0 Z" fill="var(--dive-rock-3)" opacity={0.6} />
      <path d="M 2558 0 L 2594 120 L 2628 0 Z" fill="var(--dive-rock-3)" opacity={0.6} />
    </LayerSvg>
  );
}

/* 12. ARCH — the masonry rail portal (scales 1.75, origin bottom centre) ---- */

export function ArchLayer(props: LayerProps) {
  return (
    <LayerSvg {...props}>
      <defs>
        <linearGradient id="dv-arch-soft" x1="0" y1="510" x2="0" y2="760" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--dive-rock-1)" stopOpacity="0" />
          <stop offset="1" stopColor="var(--dive-rock-1)" stopOpacity="1" />
        </linearGradient>
      </defs>
      {/* soft atmospheric entry above the rock band (no torn-collage edge) */}
      <path
        d="M 0 516 C 240 542 460 500 700 526 C 980 556 1180 504 1344 530 C 1520 508 1760 546 2000 518 C 2240 496 2480 540 2688 514 L 2688 800 L 0 800 Z"
        fill="url(#dv-arch-soft)"
      />
      {/* solid body: top band (44-61%) + two legs; the opening widens downward */}
      <path
        d="M 0 676 C 240 702 460 660 700 686 C 980 716 1180 664 1344 690 C 1520 668 1760 706 2000 678 C 2240 656 2480 700 2688 674
           L 2688 1520 L 2128 1520
           C 1980 1240 1830 1000 1740 927
           L 950 927
           C 860 1000 710 1240 560 1520
           L 0 1520 Z"
        fill="var(--dive-rock-1)"
      />
      {/* strata in the band */}
      <path d="M 120 800 C 500 762 900 812 1344 782 C 1790 754 2200 800 2560 776" stroke="var(--dive-rock-3)" strokeWidth={14} opacity={0.35} fill="none" />
      <path d="M 60 872 C 460 836 900 884 1344 856 C 1800 828 2260 872 2620 850" stroke="var(--dive-rock-3)" strokeWidth={10} opacity={0.32} fill="none" />
      <path d="M 200 730 C 560 700 940 744 1344 716 C 1740 690 2140 736 2500 712" stroke="var(--dive-rock-3)" strokeWidth={8} opacity={0.28} fill="none" />
      {/* dressed portal ring tracing the opening */}
      <path d="M 950 927 C 860 1000 710 1240 560 1520" stroke="var(--dive-stone-3)" strokeWidth={44} fill="none" />
      <path d="M 1740 927 C 1830 1000 1980 1240 2128 1520" stroke="var(--dive-stone-3)" strokeWidth={44} fill="none" />
      <path d="M 950 927 L 1740 927" stroke="var(--dive-stone-3)" strokeWidth={44} />
      <path d="M 950 977 L 1740 977" stroke="var(--dive-rock-3)" strokeWidth={10} opacity={0.55} />
      <path
        d="M 950 927 C 860 1000 710 1240 560 1520 M 1740 927 C 1830 1000 1980 1240 2128 1520 M 950 927 L 1740 927"
        stroke="var(--dive-glow)"
        strokeWidth={5}
        opacity={0.6}
        fill="none"
      />
      {/* inner recess ring — tunnel depth */}
      <path d="M 1010 1006 C 930 1072 810 1280 690 1520" stroke="var(--dive-rock-3)" strokeWidth={16} opacity={0.8} fill="none" />
      <path d="M 1678 1006 C 1758 1072 1878 1280 1998 1520" stroke="var(--dive-rock-3)" strokeWidth={16} opacity={0.8} fill="none" />
      {/* keystone straddling the ring */}
      <path d="M 1284 852 L 1404 852 L 1384 934 L 1304 934 Z" fill="var(--dive-stone-3)" stroke="var(--dive-rock-3)" strokeWidth={4} />
      <path d="M 1284 852 L 1404 852" stroke="var(--dive-glow)" strokeWidth={4} opacity={0.6} />
      {/* shoulder pines sitting on the rock */}
      <g id="dv-arch-shoulder">
        <Pine x={150} base={706} h={160} s={0.95} />
        <Pine x={310} base={692} h={120} s={0.75} />
        <Pine x={470} base={700} h={140} s={0.85} />
        <Pine x={580} base={694} h={100} s={0.65} />
        <Frond x={230} y={708} len={130} wid={76} rot={72} />
        <Frond x={420} y={704} len={110} wid={66} rot={82} />
      </g>
      <use href="#dv-arch-shoulder" transform="translate(2688 0) scale(-1 1)" />
    </LayerSvg>
  );
}

/* 13. FLAGS — hanging signal pennants in front of the tunnel ---------------- */

export function FlagsLayer(props: LayerProps) {
  const COLORS = ["var(--dive-flag-a)", "var(--dive-flag-b)", "var(--dive-flag-d)", "var(--dive-flag-c)"];
  const banners = Array.from({ length: 26 }, (_, i) => ({
    x: 240 + i * 88 + (i % 5) * 10,
    w: 26 + (i % 3) * 7,
    len: 290 + (i % 7) * 44,
    color: COLORS[i % 4],
    rot: ((i % 5) - 2) * 1.1,
  }));
  return (
    <LayerSvg {...props}>
      {banners.map((b, i) => (
        <g key={i} transform={`translate(${b.x} 18) rotate(${b.rot} ${b.w / 2} 0)`}>
          <path
            d={`M 0 0 H ${b.w} V ${b.len - 24} L ${b.w * 0.72} ${b.len - 7} L ${b.w * 0.5} ${b.len} L ${b.w * 0.28} ${b.len - 7} L 0 ${b.len - 24} Z`}
            fill={b.color}
            opacity={0.94}
          />
          <path d={`M ${b.w * 0.7} 0 H ${b.w} V ${b.len - 24} L ${b.w * 0.72} ${b.len - 7} Z`} fill="var(--dive-ink)" opacity={0.16} />
          <circle cx={b.w / 2} cy={6} r={4.5} fill="var(--dive-ink)" opacity={0.6} />
        </g>
      ))}
    </LayerSvg>
  );
}
