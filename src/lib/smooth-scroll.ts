"use client";

import Lenis from "lenis";

/* ---------------------------------------------------------------------------
   Lenis singleton (lerp 0.085, wheelMultiplier 0.9, smoothWheel).
   1.1.13 ignores autoRaf, so the owner drives lenis.raf(now) inside its own
   requestAnimationFrame loop (see dive-hero.tsx). Programmatic scrolling must
   go through here so nothing fights the smoothing.
--------------------------------------------------------------------------- */

let lenis: Lenis | null = null;

export function initLenis(): Lenis {
  if (lenis) return lenis;
  lenis = new Lenis({
    lerp: 0.085,
    wheelMultiplier: 0.9,
    smoothWheel: true,
  });
  return lenis;
}

export function destroyLenis() {
  lenis?.destroy();
  lenis = null;
}

export function getLenis() {
  return lenis;
}

export interface SmoothScrollOptions {
  /** negative offset compensates for the sticky header */
  offset?: number;
  immediate?: boolean;
}

export function smoothScrollTo(target: HTMLElement | number, opts: SmoothScrollOptions = {}) {
  const { offset = 0, immediate = false } = opts;
  if (lenis) {
    lenis.scrollTo(target, { offset, immediate });
    return;
  }
  if (typeof target === "number") {
    window.scrollTo({ top: target + offset, behavior: "smooth" });
  } else {
    const y = target.getBoundingClientRect().top + window.scrollY + offset;
    window.scrollTo({ top: y, behavior: "smooth" });
  }
}

/* Route every in-page anchor click through Lenis so the whole site
   (header logo, dive nav, footer links) shares one smooth motion. */
export function installAnchorSmoothing(offset = -64): () => void {
  const handler = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    const anchor = (event.target as Element | null)?.closest?.("a[href^='#']");
    if (!anchor) return;
    const href = anchor.getAttribute("href");
    if (!href || href.length < 2) return;
    const el = document.getElementById(href.slice(1));
    if (!el) return;
    event.preventDefault();
    if (lenis) {
      lenis.scrollTo(el, { offset });
    } else {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };
  document.addEventListener("click", handler);
  return () => document.removeEventListener("click", handler);
}
