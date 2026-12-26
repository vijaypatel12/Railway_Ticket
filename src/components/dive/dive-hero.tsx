"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { createDiveEngine, DIVE_REST_U } from "./engine";
import { PhotoScene } from "./photo-layers";
import { destroyLenis, initLenis, installAnchorSmoothing } from "@/lib/smooth-scroll";

/* ---------------------------------------------------------------------------
   The scroll-dive hero: a 420vh track, a pinned stage, and one continuous
   camera move through the layered station -> portal -> junction scene.
   The only copy is a thin centred nav row (plus a scroll hint icon).
--------------------------------------------------------------------------- */

const NAV_ITEMS: Array<{ label: string | null; href: string; external?: boolean }> = [
  { label: "Search", href: "#search" },
  { label: "Routes", href: "#routes" },
  { label: "Why", href: "#why" },
  { label: null, href: "#top" }, // logo, index 3
  { label: "How it works", href: "#how-it-works" },
  { label: "FAQ", href: "#faq" },
  { label: "IRCTC", href: "https://www.irctc.co.in/nget/train-search", external: true },
];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function DiveHero() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const engine = createDiveEngine(root);
    const html = document.documentElement;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let raf = 0;
    let disposeAnchors: (() => void) | undefined;
    let top = 0;
    let total = 1;
    let lastP = -1;
    const phrase = root.querySelector<HTMLElement>("[data-dive-phrase]");

    const measure = () => {
      engine.measure();
      top = root.offsetTop;
      total = Math.max(1, root.offsetHeight - window.innerHeight);
    };

    if (reduced) {
      /* no dive, no Lenis, no loop: the still frame of the portal over the junction */
      html.classList.add("dive-ready");
      measure();
      engine.render(DIVE_REST_U);
      const onResize = () => {
        measure();
        engine.render(DIVE_REST_U);
      };
      window.addEventListener("resize", onResize);
      return () => {
        window.removeEventListener("resize", onResize);
        html.classList.remove("dive-ready");
      };
    }

    const lenis = initLenis();
    disposeAnchors = installAnchorSmoothing(-64);
    measure();
    engine.render(0); // once at p = 0 before the first frame

    /* load: wait for fonts (and the photo layers' first paint), then let the
       card fade in and the nav rise */
    const ready = () => html.classList.add("dive-ready");
    const fonts = (document as Document & { fonts?: FontFaceSet | undefined }).fonts;
    void Promise.race([
      fonts ? fonts.ready.then(() => undefined) : Promise.resolve(),
      new Promise<void>((resolve) => setTimeout(resolve, 900)),
    ]).then(() => {
      requestAnimationFrame(() => requestAnimationFrame(ready));
    });

    const loop = (now: number) => {
      lenis.raf(now); // Lenis 1.1.13 ignores autoRaf — drive it ourselves
      const scroll = lenis.scroll;
      const p = clamp((scroll - top) / total, 0, 1);
      if (Math.abs(p - lastP) > 1e-5) {
        lastP = p;
        engine.render(clamp((p - 0.03) / 0.94, 0, 1));
        html.classList.toggle("dive-started", p > 0.004);

        /* the title card hands over to the dive as soon as the ride begins */
        if (phrase) {
          const fade = clamp(1 - p / 0.055, 0, 1);
          phrase.style.opacity = fade.toFixed(3);
          phrase.style.transform = `translate3d(-50%, ${(-p * 140).toFixed(1)}px, 0)`;
          phrase.style.visibility = fade <= 0 ? "hidden" : "visible";
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) raf = requestAnimationFrame(loop);
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", measure);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
      document.removeEventListener("visibilitychange", onVisibility);
      disposeAnchors?.();
      html.classList.remove("dive-ready", "dive-started");
      destroyLenis();
    };
  }, []);

  const itemStyle = (i: number) => ({ "--i": i }) as CSSProperties;

  return (
    <div ref={rootRef} className="dive" id="dive">
      <div className="dive-stage">
        <div className="dive-card">
          <div className="dive-frame" data-dive="frame">
            <PhotoScene />
          </div>

          <div className="dive-phrase" data-dive-phrase>
            <p className="dive-phrase-eyebrow">
              <span className="dive-phrase-dot" aria-hidden="true" />
              Same train · smarter seat
            </p>
            <p className="dive-phrase-line">
              Every waitlist is a route
              <br />
              <em>we haven&rsquo;t split yet.</em>
            </p>
            <p className="dive-phrase-sub">Scroll to watch the agent find your seat.</p>
          </div>

          <nav className="dive-nav" aria-label="Main">
            {NAV_ITEMS.map((item, i) =>
              item.label === null ? (
                <a key="logo" href="#top" aria-label="Book_Ticket_App home" className="dive-logo" style={itemStyle(i)}>
                  <svg viewBox="0 0 48 22" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M1 21 L15 4 L24 14 L31 7 L47 21" />
                    <path d="M10 21 L15 15 L19 21" />
                    <path d="M27 21 L31 16 L36 21" />
                  </svg>
                </a>
              ) : (
                <a
                  key={item.label}
                  href={item.href}
                  style={itemStyle(i)}
                  {...(item.external ? { target: "_blank", rel: "noopener noreferrer" } : undefined)}
                >
                  {item.label}
                </a>
              )
            )}
          </nav>

          <div className="dive-hint" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
