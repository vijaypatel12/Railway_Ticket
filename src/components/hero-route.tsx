"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";

/**
 * Stylised route line (not a map): a train dot travels BPL -> NK -> CSMT,
 * the line splits into two legs at a pulsing junction node, and a faint
 * dashed "direct" line runs underneath. Loops gently; pauses when the tab
 * is hidden or the visual scrolls out of view; static under reduced motion.
 */

const CYCLE_MS = 9200;
const DRAW_MS = 1500;
const LEG1_MS = 2600;
const PAUSE_MS = 800;
const LEG2_MS = 2600;

function smooth(t: number) {
  return t * t * (3 - 2 * t);
}

export function HeroRoute({ className }: { className?: string }) {
  const leg1Ref = useRef<SVGPathElement>(null);
  const leg2Ref = useRef<SVGPathElement>(null);
  const dotRef = useRef<SVGGElement>(null);
  const reduced = useReducedMotion();
  const staticMode = reduced;

  useEffect(() => {
    if (reduced) return;
    const leg1 = leg1Ref.current;
    const leg2 = leg2Ref.current;
    const dot = dotRef.current;
    if (!leg1 || !leg2 || !dot) return;

    let raf = 0;
    let running = false;
    let inView = true;
    const start = performance.now();

    const setDot = (x: number, y: number, opacity: number) => {
      dot.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
      dot.setAttribute("opacity", opacity.toFixed(2));
    };

    const frame = (ts: number) => {
      const t = ((ts - start) % CYCLE_MS + CYCLE_MS) % CYCLE_MS;
      const len1 = leg1.getTotalLength();
      const len2 = leg2.getTotalLength();

      if (t < DRAW_MS) {
        setDot(70, 130, 0);
      } else if (t < DRAW_MS + LEG1_MS) {
        const p = smooth((t - DRAW_MS) / LEG1_MS);
        const pt = leg1.getPointAtLength(p * len1);
        setDot(pt.x, pt.y, 1);
      } else if (t < DRAW_MS + LEG1_MS + PAUSE_MS) {
        const pt = leg1.getPointAtLength(len1);
        setDot(pt.x, pt.y, 1);
      } else if (t < DRAW_MS + LEG1_MS + PAUSE_MS + LEG2_MS) {
        const p = smooth((t - DRAW_MS - LEG1_MS - PAUSE_MS) / LEG2_MS);
        const pt = leg2.getPointAtLength(p * len2);
        setDot(pt.x, pt.y, 1);
      } else {
        const pt = leg2.getPointAtLength(len2);
        setDot(pt.x, pt.y, Math.max(0, 1 - (t - (DRAW_MS + LEG1_MS + PAUSE_MS + LEG2_MS)) / 700));
      }
      raf = requestAnimationFrame(frame);
    };

    const startLoop = () => {
      if (running || !inView || document.hidden) return;
      running = true;
      raf = requestAnimationFrame(frame);
    };
    const stopLoop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    const onVisibility = () => (document.hidden ? stopLoop() : startLoop());

    const io = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? true;
        if (inView) startLoop();
        else stopLoop();
      },
      { threshold: 0.05 }
    );
    io.observe(dot);

    document.addEventListener("visibilitychange", onVisibility);
    startLoop();
    return () => {
      stopLoop();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [reduced]);

  return (
    <svg
      viewBox="0 0 900 240"
      className={className}
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio="xMidYMid meet"
    >
      {/* faint dashed "direct" line the waitlisted ticket would take */}
      <path
        d="M 70 130 C 300 118, 560 112, 830 130"
        fill="none"
        className="stroke-muted-foreground/55"
        strokeWidth="2"
        strokeDasharray="1 13"
        strokeLinecap="round"
        pathLength={1}
      />

      {/* leg 1: origin -> junction */}
      <path
        ref={leg1Ref}
        d="M 70 130 C 190 130, 330 95, 450 68"
        fill="none"
        className="route-draw stroke-success/80"
        strokeWidth="3.5"
        strokeLinecap="round"
        pathLength={1}
      />
      {/* leg 2: junction -> destination */}
      <path
        ref={leg2Ref}
        d="M 450 68 C 565 46, 655 58, 830 130"
        fill="none"
        className="route-draw stroke-success"
        strokeWidth="3.5"
        strokeLinecap="round"
        pathLength={1}
        style={{ animationDelay: "0.45s" }}
      />

      {/* intermediate station ticks */}
      {[
        [205, 128],
        [330, 100],
        [568, 52],
        [660, 62],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="4.5" className="fill-muted-foreground/45" />
      ))}

      {/* origin node */}
      <circle cx="70" cy="130" r="7" className="fill-ink dark:fill-foreground" />
      <circle cx="70" cy="130" r="12" fill="none" className="stroke-ink/25 dark:stroke-foreground/25" />

      {/* destination node */}
      <circle cx="830" cy="130" r="7" className="fill-ink dark:fill-foreground" />
      <circle cx="830" cy="130" r="12" fill="none" className="stroke-ink/25 dark:stroke-foreground/25" />

      {/* junction node with pulsing rings */}
      <circle cx="450" cy="68" r="24" fill="none" className="pulse-ring stroke-warning/50" />
      <circle cx="450" cy="68" r="24" fill="none" className="pulse-ring stroke-warning/35" style={{ animationDelay: "0.7s" }} />
      <circle cx="450" cy="68" r="8.5" className="fill-warning" />
      <circle cx="450" cy="68" r="14" fill="none" className="stroke-warning/55" strokeWidth="1.5" />

      {/* travelling train dot (static at junction under reduced motion) */}
      <g ref={dotRef} transform={staticMode ? "translate(450 68)" : "translate(70 130)"} opacity={staticMode ? 1 : 0}>
        <circle r="11" className="fill-success/22" />
        <circle r="5.5" className="fill-success" />
      </g>

      {/* labels */}
      <g className="fill-muted-foreground font-mono" style={{ fontSize: 26 }}>
        <text x="70" y="170" textAnchor="middle">BPL</text>
        <text x="830" y="170" textAnchor="middle">CSMT</text>
        <text x="450" y="36" textAnchor="middle" className="fill-warning font-semibold">NK</text>
      </g>
      <text x="450" y="104" textAnchor="middle" className="hidden fill-muted-foreground sm:inline" style={{ fontSize: 20 }}>
        switch berth · 42 min
      </text>
    </svg>
  );
}
