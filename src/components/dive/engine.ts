/* ---------------------------------------------------------------------------
   Scroll-dive engine.

   Progress: p = (scroll − diveTop) / (diveHeight − viewportHeight), then
   u = (p − 0.03) / 0.94 — a short hold at the very top and bottom.

   Every animated value is keyed at three points — A (u=0, the station),
   B (u=0.42, the portal framing the junction), C (u=1, inside the tunnel) —
   and interpolated on ONE monotone cubic Hermite spline through
   (0,A),(0.42,B),(1,C): zero tangent at A and C, and at B the weighted
   harmonic mean of the two segment slopes. The move never stops at B and
   never overshoots; layers differ only in how far they travel (parallax).
--------------------------------------------------------------------------- */

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function spline(a: number, b: number, c: number, u: number): number {
  const xB = 0.42;
  const d0 = (b - a) / xB;
  const d1 = (c - b) / (1 - xB);
  const m = d0 * d1 > 0 ? 1 / (xB / d0 + (1 - xB) / d1) : 0;
  const hermite = (y0: number, m0: number, y1: number, m1: number, h: number, t: number) => {
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * y0 +
      (t3 - 2 * t2 + t) * h * m0 +
      (-2 * t3 + 3 * t2) * y1 +
      (t3 - t2) * h * m1
    );
  };
  if (u <= xB) return hermite(a, 0, b, m, xB, clamp(u, 0, 1) / xB);
  return hermite(b, m, c, 0, 1 - xB, (u - xB) / (1 - xB));
}

/* Layer keyframes: vertical offset in frame heights (positive = down). */

interface LayerSpec {
  a: number;
  b: number;
  c: number;
  /** horizontal push in frame widths (tree halves) */
  dx?: number;
  /** soft bottom fade strength; the cut edge must never show as a hard line */
  fade?: number;
  fadeSpeed?: number;
  /** static band mask: only from bandTop% of the layer's own height down */
  bandTop?: number;
  bandBottom?: number;
  feather?: number;
}

const LAYER_SPECS: Record<string, LayerSpec> = {
  sky: { a: 0, b: 0, c: -0.12 },
  side: { a: 0, b: -0.15, c: -0.6, fade: 10 },
  stairsBase: { a: 0, b: -0.1, c: -0.6 },
  hall: { a: 0, b: -0.1, c: -0.6 },
  stairs2: { a: 0, b: -0.15, c: -0.63, bandTop: 66, feather: 1.2, fade: 5, fadeSpeed: 40 },
  people2: { a: 0, b: -0.15, c: -0.63, bandTop: 66.8, bandBottom: 72, feather: 0.6 },
  stairs3: { a: 0, b: -0.2, c: -0.66, bandTop: 72, feather: 1.2, fade: 7, fadeSpeed: 30 },
  people3: { a: 0, b: -0.2, c: -0.66, bandTop: 71.6, feather: 0.6 },
  larchL: { a: 0, b: -0.2, c: -0.8, dx: -7, fade: 30 },
  larchR: { a: 0, b: -0.2, c: -0.8, dx: 7, fade: 30 },
  pav: { a: 0, b: -0.2, c: -0.85, fade: 14 },
  midL: { a: 0, b: -0.27, c: -0.95, dx: -5, fade: 18 },
  midR: { a: 0, b: -0.27, c: -0.95, dx: 5, fade: 18 },
  nearL: { a: 0, b: -0.36, c: -1.2, dx: -6, fade: 34 },
  nearR: { a: 0, b: -0.36, c: -1.2, dx: 6, fade: 34 },
};

export const DIVE_REST_U = (0.42 - 0.03) / 0.94; // reduced-motion freeze point (portal over the junction)

export function createDiveEngine(root: HTMLElement) {
  const els = new Map<string, HTMLElement>();
  root.querySelectorAll<HTMLElement>("[data-dive]").forEach((el) => {
    els.set(el.dataset.dive ?? "", el);
  });

  let spare = 0; // viewport height − frame height (negative when the frame is taller)

  const setMask = (el: HTMLElement, gradient: string) => {
    el.style.setProperty("mask-image", gradient);
    el.style.setProperty("-webkit-mask-image", gradient);
  };

  const bandMask = (spec: LayerSpec, y: number): string => {
    const stops: Array<[number, string]> = [];
    if (spec.bandTop != null) {
      const f = spec.feather ?? 1.2;
      stops.push([spec.bandTop, "transparent"]);
      stops.push([spec.bandTop + f, "black"]);
      if (spec.bandBottom != null) {
        stops.push([spec.bandBottom - f, "black"]);
        stops.push([spec.bandBottom, "transparent"]);
      }
    }
    if (spec.fade) {
      const speed = spec.fadeSpeed ?? 6;
      const f = spec.fade * Math.min(1, -y * speed);
      if (f > 0.05) {
        stops.push([100 - f, "black"]);
        stops.push([100, "transparent"]);
      }
    }
    if (!stops.length) return "none";
    stops.sort((p, q) => p[0] - q[0]);
    return `linear-gradient(to bottom, ${stops.map(([o, c]) => `${c} ${o.toFixed(2)}%`).join(", ")})`;
  };

  function render(u: number) {
    /* parallax layers */
    for (const [name, spec] of Object.entries(LAYER_SPECS)) {
      const el = els.get(name);
      if (!el) continue;
      const y = spline(spec.a, spec.b, spec.c, u);
      /* dx is a percentage of the frame width; the split eases out from 0 */
      const dx = spec.dx ? spline(0, spec.dx, spec.dx, u) : 0;
      el.style.transform = `translate3d(${dx.toFixed(3)}%, ${(y * 100).toFixed(3)}%, 0)`;
      setMask(el, bandMask(spec, y));
    }

    /* flags — hang in front, fade in late, rise slightly at the end */
    const flags = els.get("flags");
    if (flags) {
      const fy = spline(0.14, 0.14, 0, u);
      flags.style.transform = `translate3d(0, ${(fy * 100).toFixed(3)}%, 0)`;
      flags.style.opacity = clamp((u - 0.55) / 0.35, 0, 1).toFixed(3);
    }

    /* the portal: rises from below, then zooms 1.75x from its base */
    const arch = els.get("arch");
    const cave = els.get("cave");
    const caveIn = els.get("caveIn");
    if (arch) {
      const ay = spline(1.0, 0.16, -0.07, u);
      const asc = spline(1, 1, 1.75, u);
      arch.style.transform = `translate3d(0, ${(ay * 100).toFixed(3)}%, 0) scale(${asc.toFixed(4)})`;
      /* once past B the lifting legs dissolve into the tunnel walls */
      let archMask = "none";
      if (u > 0.42) {
        const tC = clamp((u - 0.42) / 0.58, 0, 1);
        const fb = 26 * clamp(tC / 0.35, 0, 1);
        archMask = `linear-gradient(to bottom, black ${(100 - fb).toFixed(2)}%, transparent 100%)`;
      }
      setMask(arch, archMask);

      /* the interior is only seen through the portal's opening */
      if (cave && caveIn) {
        const cy = spline(0.22, 0.2, 0, u);
        const cs = spline(0.8, 0.8, 1, u);
        caveIn.style.transform = `translate3d(0, ${(cy * 100).toFixed(3)}%, 0) scale(${cs.toFixed(4)})`;
        const seal = (1 + (0.6 - 1) * asc + ay) * 100;
        const feather = 11 * asc;
        setMask(
          cave,
          `linear-gradient(to bottom, transparent ${clamp(seal - feather, 0, 100).toFixed(2)}%, black ${clamp(seal, 0, 100).toFixed(2)}%)`
        );
        cave.style.visibility = seal - feather >= 100 ? "hidden" : "visible";
      }
    }

    /* frame pan on screens where the 16:9 frame is taller than the viewport */
    const frame = els.get("frame");
    if (frame) {
      if (spare < 0) {
        const k = spline(0, 1, 1, u);
        frame.style.transform = `translate3d(-50%, ${(spare * 0.6 * k).toFixed(1)}px, 0)`;
      } else {
        frame.style.transform = "translate3d(-50%, 0, 0)";
      }
    }
  }

  function measure() {
    const frame = els.get("frame");
    if (frame) spare = window.innerHeight - frame.getBoundingClientRect().height;
  }

  return { render, measure, els };
}
