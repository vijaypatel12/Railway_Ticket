"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Radar, ShieldCheck, Split, TrainFront } from "lucide-react";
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
import { useAuth } from "@/features/auth/use-auth";
import { useAuthModal } from "@/features/auth/auth-modal-provider";

const FEATURE_PILLS = [
  { icon: TrainFront, label: "Same train · 2 legs" },
  { icon: Radar, label: "Live fare & chart" },
  { icon: Split, label: "Instant split check" },
  { icon: ShieldCheck, label: "No IRCTC password" },
];

export default function Home() {
  const reduced = useReducedMotion();
  const { user, loading: authLoading } = useAuth();
  const { openAuthModal } = useAuthModal();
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
        <section id="search" className="relative scroll-mt-20 overflow-x-clip">
          {/* Subtle animated rail-grid backdrop */}
          <div className="grid-mesh-subtle pointer-events-none absolute inset-x-0 top-0 h-[440px]" aria-hidden="true" />
          <div
            className="pointer-events-none absolute left-1/2 top-8 h-64 w-[min(92vw,760px)] -translate-x-1/2 rounded-full bg-success/8 blur-3xl"
            aria-hidden="true"
          />

          <div className="relative pb-6 pt-10 text-center sm:pb-8 sm:pt-14">
            <div className="relative mx-auto max-w-3xl px-4">
              <motion.p
                initial={reduced ? false : { opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.45, ease: "easeOut" }}
                className="mx-auto mb-4 inline-flex items-center justify-center gap-2 rounded-full border border-border/80 bg-card/75 px-3.5 py-1.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.24em] text-muted-foreground shadow-sm backdrop-blur"
              >
                <span className="dot-breathe inline-block size-1.5 rounded-full bg-success" aria-hidden="true" />
                Live search · split tickets · smarter seat
              </motion.p>

              <motion.h1
                initial={reduced ? false : { opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ type: "spring", stiffness: 200, damping: 24, delay: 0.05 }}
                className="text-balance font-display text-[2.1rem] font-bold leading-[1.08] tracking-tight sm:text-5xl"
              >
                One journey. Two legs.{" "}
                <span className="relative whitespace-nowrap text-success">
                  Zero waitlist.
                  <svg viewBox="0 0 220 10" className="absolute -bottom-1.5 left-0 w-full" aria-hidden="true" preserveAspectRatio="none">
                    <motion.path
                      d="M2 8 Q 110 0 218 6"
                      fill="none"
                      className="stroke-success/65"
                      strokeWidth="3"
                      strokeLinecap="round"
                      initial={reduced ? { pathLength: 1 } : { pathLength: 0 }}
                      whileInView={{ pathLength: 1 }}
                      viewport={{ once: true, margin: "-40px" }}
                      transition={{ duration: 0.9, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </svg>
                </span>
              </motion.h1>

              <motion.p
                initial={reduced ? false : { opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.45, delay: 0.12 }}
                className="mx-auto mt-4 max-w-xl text-balance text-[15px] leading-relaxed text-muted-foreground sm:text-[16.5px]"
              >
                Search live trains, official fares, charts &amp; availability — aur agar direct ticket waitlisted ho toh har train par{" "}
                <em className="not-italic font-medium text-foreground">Find Split Ticket</em> dabakar{" "}
                same train mein 2 separate tickets (jaise{" "}
                <span className="font-mono text-foreground">PPI → ET + ET → BPL</span>) seedha book karein.
              </motion.p>

              {/* Feature pills rail */}
              <motion.div
                initial={reduced ? false : { opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.4, delay: 0.18 }}
                className="mt-5 flex flex-wrap items-center justify-center gap-2"
              >
                {FEATURE_PILLS.map((item) => (
                  <span
                    key={item.label}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border/75 bg-card/75 px-3 py-1 text-[11.5px] font-medium text-muted-foreground shadow-sm backdrop-blur transition-colors hover:border-primary/35 hover:text-foreground"
                  >
                    <item.icon className="size-3.5 text-primary" aria-hidden="true" />
                    {item.label}
                  </span>
                ))}
                {!authLoading && !user && (
                  <button
                    type="button"
                    onClick={() => openAuthModal("login")}
                    className="inline-flex items-center gap-1.5 rounded-full border border-primary/35 bg-accent/80 px-3 py-1 text-[11.5px] font-semibold text-accent-foreground transition-all hover:border-primary/60 hover:bg-accent"
                  >
                    Sign in to save trips
                    <ArrowRight className="size-3" aria-hidden="true" />
                  </button>
                )}
              </motion.div>

              <motion.div
                initial={reduced ? false : { opacity: 0, scale: 0.97 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.55, delay: 0.18 }}
                className="mx-auto mt-6 w-full max-w-2xl sm:mt-8"
              >
                <HeroRoute className="h-auto w-full" />
              </motion.div>
            </div>
          </div>

          <div className="relative px-4 pb-8 sm:px-6">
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
