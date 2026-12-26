"use client";

import { useState } from "react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { HeroRoute } from "@/components/hero-route";
import { HowItWorks } from "@/components/how-it-works";
import { DiveHero } from "@/components/dive/dive-hero";
import { StatsBand } from "@/components/stats-band";
import { RoutesGallery } from "@/components/routes-gallery";
import { WhySplits } from "@/components/why-splits";
import { Faq } from "@/components/faq";
import { TrainExplorer } from "@/features/trains/train-explorer";
import { PRESETS } from "@/features/search/presets";
import { smoothScrollTo } from "@/lib/smooth-scroll";

export default function Home() {
  const [routeState, setRouteState] = useState({
    from: "PPI",
    to: "BPL",
    seq: 0,
  });

  const jumpToRoute = (from: string, to: string) => {
    setRouteState((prev) => ({ from, to, seq: prev.seq + 1 }));
    const el = document.getElementById("search");
    if (el) smoothScrollTo(el, { offset: -64 });
  };

  return (
    <div id="top" className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader />

      <main className="flex-1">
        {/* ---------------- Scroll-dive hero ---------------- */}
        <DiveHero />

        {/* ---------------- Unified Live Train Search + Split Tickets ---------------- */}
        <section id="search" className="relative scroll-mt-20">
          <div className="relative pb-6 pt-10 text-center sm:pb-8 sm:pt-14">
            <div className="relative mx-auto max-w-3xl px-4">
              <p className="mb-3 flex items-center justify-center gap-2 font-mono text-[10.5px] font-medium uppercase tracking-[0.28em] text-muted-foreground">
                <span className="dot-breathe inline-block size-1.5 rounded-full bg-success" aria-hidden="true" />
                Live search · split tickets · smarter seat
              </p>
              <h1 className="text-balance font-display text-[2.1rem] font-bold leading-[1.08] tracking-tight sm:text-5xl">
                One journey. Two legs.{" "}
                <span className="relative whitespace-nowrap text-success">
                  Zero waitlist.
                  <svg viewBox="0 0 220 10" className="absolute -bottom-1.5 left-0 w-full" aria-hidden="true" preserveAspectRatio="none">
                    <path d="M2 8 Q 110 0 218 6" fill="none" className="stroke-success/60" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                </span>
              </h1>
              <p className="mx-auto mt-4 max-w-xl text-balance text-[15px] leading-relaxed text-muted-foreground sm:text-[16.5px]">
                Search live trains, official fares, charts &amp; availability — aur agar direct ticket waitlisted ho toh har train par{" "}
                <em className="not-italic font-medium text-foreground">Find Split Ticket</em> dabakar{" "}
                same train mein 2 separate tickets (jaise{" "}
                <span className="font-mono text-foreground">PPI → ET + ET → BPL</span>) seedha book karein.
              </p>
              <div className="mx-auto mt-6 w-full max-w-2xl sm:mt-8">
                <HeroRoute className="h-auto w-full" />
              </div>
            </div>
          </div>

          <div className="px-4 pb-8 sm:px-6">
            <TrainExplorer
              key={`explorer-${routeState.seq}`}
              defaultFrom={routeState.from}
              defaultTo={routeState.to}
            />
          </div>
        </section>

        <StatsBand />

        <RoutesGallery
          onRunPreset={(id) => {
            const preset = PRESETS.find((p) => p.id === id);
            if (preset) jumpToRoute(preset.from, preset.to);
          }}
        />

        <WhySplits />

        <HowItWorks />

        <Faq />
      </main>

      <SiteFooter />
    </div>
  );
}
