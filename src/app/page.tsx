"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { GitBranch, Radar, Route, TrainFront } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { HeroRoute } from "@/components/hero-route";
import { HowItWorks } from "@/components/how-it-works";
import { DiveHero } from "@/components/dive/dive-hero";
import { StatsBand } from "@/components/stats-band";
import { RoutesGallery } from "@/components/routes-gallery";
import { WhySplits } from "@/components/why-splits";
import { Faq } from "@/components/faq";
import { AgentTrace } from "@/features/search/agent-trace";
import { ResultsSection } from "@/features/search/results";
import { ErrorState } from "@/features/search/error-state";
import { SplitDrawer } from "@/features/search/split-drawer";
import { SearchPanel, presetToForm, type SearchFormValue } from "@/features/search/search-panel";
import { PRESETS } from "@/features/search/presets";
import { useSplitSearch } from "@/features/search/use-split-search";
import { stationByCode } from "@/data/stations";
import { tomorrowISO } from "@/lib/format";
import { smoothScrollTo } from "@/lib/smooth-scroll";
import type { Scenario, SearchParams, SplitOption } from "@/lib/types";

/* ---- Idle-state hint under the search card -------------------------------- */

function EmptyHint() {
  const chips = [
    { icon: TrainFront, label: "Direct check" },
    { icon: Route, label: "Route graph" },
    { icon: Radar, label: "Quota probes" },
    { icon: GitBranch, label: "Same-train pairing" },
  ];
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.35, type: "spring", stiffness: 200, damping: 26 }}
      className="mx-auto max-w-xl pb-4 text-center"
    >
      <p className="text-[13.5px] leading-relaxed text-muted-foreground">
        Run a search or tap a preset — every decision the agent makes streams in live, then the
        direct and split options sit side by side.
      </p>
      <div className="mt-3.5 flex flex-wrap justify-center gap-1.5">
        {chips.map((c, i) => (
          <span key={c.label} className="flex items-center">
            <span className="flex items-center gap-1.5 rounded-full border border-border/70 bg-card/60 px-3 py-1.5 text-[11.5px] font-medium text-muted-foreground">
              <c.icon className="size-3.5 text-primary/80" aria-hidden="true" />
              {c.label}
            </span>
            {i < chips.length - 1 && <span className="mx-1 text-muted-foreground/40" aria-hidden="true">→</span>}
          </span>
        ))}
      </div>
    </motion.div>
  );
}

/* ---- Right-hand placeholder while the agent streams ------------------------ */

function AwaitingResults({ elapsed }: { elapsed: number }) {
  return (
    <div className="rounded-[22px] border border-dashed border-border bg-card/40 p-5 sm:p-6" aria-hidden="true">
      <div className="flex items-baseline justify-between gap-2">
        <p className="font-display text-[15px] font-semibold tracking-tight">Results land here</p>
        <p className="font-mono text-[11px] text-muted-foreground">{(elapsed / 1000).toFixed(1)}s</p>
      </div>
      <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
        The agent is thinking on the left — the comparison cards appear the moment pairing
        completes. Nothing here is faked ahead of time.
      </p>
      <div className="mt-4 space-y-3">
        <div className="shimmer h-20 rounded-2xl bg-muted/70" />
        <div className="shimmer h-28 rounded-2xl bg-muted/70" />
      </div>
    </div>
  );
}

function useLiveElapsed(startedAt: number | null, running: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 120);
    return () => clearInterval(id);
  }, [running]);
  return startedAt == null ? 0 : now - startedAt;
}

/* ---- Page ------------------------------------------------------------------- */

export default function Home() {
  const search = useSplitSearch();
  const reduced = useReducedMotion();
  const [form, setForm] = useState<SearchFormValue>({
    from: null,
    to: null,
    date: "",
    class: "SL",
    quota: "GN",
    train: "",
  });
  const [selectedSplit, setSelectedSplit] = useState<SplitOption | null>(null);
  const traceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- client-only default (avoids SSR date mismatch)
    setForm((f) => (f.date ? f : { ...f, date: tomorrowISO() }));
  }, []);

  const active = search.phase !== "idle";
  const running = search.phase === "streaming";
  const elapsed = useLiveElapsed(search.startedAt, running);

  const scrollToTrace = (delayMs = 0) => {
    window.setTimeout(() => {
      if (traceRef.current) {
        if (reduced) traceRef.current.scrollIntoView({ behavior: "auto", block: "start" });
        else smoothScrollTo(traceRef.current, { offset: -60 });
      }
    }, delayMs);
  };

  /* re-align once results land (the hero collapse shifts layout mid-scroll) */
  const lastPhase = useRef(search.phase);
  useEffect(() => {
    if (lastPhase.current !== "done" && search.phase === "done") {
      scrollToTrace(150);
    }
    lastPhase.current = search.phase;
  }, [search.phase]);

  const runSearch = (params: SearchParams) => {
    setSelectedSplit(null); // close any open drawer before a fresh run
    search.run(params);
    scrollToTrace(520); // after the hero collapse settles
  };

  const handleSubmit = () => {
    if (!form.from || !form.to || !form.date) return;
    const params: SearchParams = {
      from: form.from.code,
      to: form.to.code,
      date: form.date,
      class: form.class,
      quota: form.quota,
      train: form.train.trim() || undefined,
    };
    runSearch(params);
  };

  const handlePreset = (preset: (typeof PRESETS)[number]) => {
    const date = form.date || tomorrowISO();
    setForm(presetToForm(preset, date, form.class, form.quota));
    runSearch({
      from: preset.from,
      to: preset.to,
      date,
      class: form.class,
      quota: form.quota,
      train: preset.train,
    });
  };

  const handleRerun = (params: SearchParams) => {
    setForm((f) => ({
      ...f,
      from: stationByCode(params.from) ?? f.from,
      to: stationByCode(params.to) ?? f.to,
      date: params.date,
      class: params.class,
      quota: params.quota ?? f.quota,
      train: params.train ?? "",
    }));
    runSearch(params);
  };

  const handleScenario = (scenario: Scenario) => {
    const preset = PRESETS[0];
    const date = form.date || tomorrowISO();
    setForm(presetToForm(preset, date, form.class, form.quota));
    runSearch({
      from: preset.from,
      to: preset.to,
      date,
      class: form.class,
      quota: form.quota,
      scenario,
    });
  };

  return (
    <div id="top" className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader />

      <main className="flex-1">
        {/* ---------------- Scroll-dive hero ---------------- */}
        <DiveHero />

        {/* ---------------- Hero + search ---------------- */}
        <section id="search" className="relative scroll-mt-20">
          <AnimatePresence initial={false}>
            {!active && (
              <motion.div
                key="hero-visual"
                initial={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0, marginBottom: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                transition={{ duration: 0.45, ease: [0.4, 0, 0.2, 1] }}
                className="overflow-hidden"
              >
                <div className="relative pb-8 pt-12 text-center sm:pb-10 sm:pt-16">
                  <div className="relative mx-auto max-w-3xl px-4">
                    <motion.p
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.02, duration: 0.5 }}
                      className="mb-3 flex items-center justify-center gap-2 font-mono text-[10.5px] font-medium uppercase tracking-[0.28em] text-muted-foreground"
                    >
                      <span className="dot-breathe inline-block size-1.5 rounded-full bg-success" aria-hidden="true" />
                      Same train · smarter seat
                    </motion.p>
                    <motion.h1
                      initial={{ opacity: 0, y: 18 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.05, type: "spring", stiffness: 200, damping: 26 }}
                      className="text-balance font-display text-[2.1rem] font-bold leading-[1.08] tracking-tight sm:text-5xl"
                    >
                      One journey. Two legs.{" "}
                      <span className="relative whitespace-nowrap text-success">
                        Zero waitlist.
                        <svg viewBox="0 0 220 10" className="absolute -bottom-1.5 left-0 w-full" aria-hidden="true" preserveAspectRatio="none">
                          <path d="M2 8 Q 110 0 218 6" fill="none" className="stroke-success/60" strokeWidth="3" strokeLinecap="round" />
                        </svg>
                      </span>
                    </motion.h1>
                    <motion.p
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.16, type: "spring", stiffness: 200, damping: 26 }}
                      className="mx-auto mt-4 max-w-xl text-balance text-[15px] leading-relaxed text-muted-foreground sm:text-[16.5px]"
                    >
                      When the direct ticket shows WL or Regret, our AI agent checks every smaller
                      segment of the <em className="not-italic font-medium text-foreground">same train</em> —
                      and finds where seats are actually free. Stay aboard, switch berths at a
                      junction, arrive confirmed.
                    </motion.p>
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.3, duration: 0.6 }}
                      className="mx-auto mt-6 w-full max-w-2xl sm:mt-8"
                    >
                      <HeroRoute className="h-auto w-full" />
                    </motion.div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <motion.div
            animate={{ paddingTop: active ? "0.5rem" : "0rem" }}
            transition={{ duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
            className="px-4 sm:px-6"
          >
            <SearchPanel
              value={form}
              onChange={(patch) => setForm((f) => ({ ...f, ...patch }))}
              onSubmit={handleSubmit}
              onPreset={handlePreset}
              running={running}
              onCancel={search.reset}
            />
          </motion.div>

          {/* ---------------- Trace + results ---------------- */}
          <div ref={traceRef} className="mx-auto mt-6 w-full max-w-6xl scroll-mt-20 px-4 pb-6 sm:px-6">
            {active ? (
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 220, damping: 26 }}
                className={`grid gap-5 lg:grid-cols-[minmax(320px,400px)_minmax(0,1fr)] ${
                  /* once the results land, both columns share one equal height so the
                     trace card and the results start and end on the same lines */
                  search.phase === "done" ? "items-stretch" : "items-start"
                }`}
              >
                {/* The trace flows with the page — no nested scrollbar, no pinning, so
                    it stays level with the results beside it. */}
                <div>
                  <AgentTrace key={search.startedAt ?? "idle"} search={search} />
                </div>
                <div>
                  {search.phase === "streaming" && <AwaitingResults elapsed={elapsed} />}
                  {search.phase === "error" && search.error && (
                    <ErrorState
                      key={`${search.error.code}-${search.error.retryAfterMs ?? 0}`}
                      error={search.error}
                      onRetry={() => {
                        /* drop a forced demo scenario on retry so it doesn't loop */
                        if (search.params) search.run({ ...search.params, scenario: undefined });
                      }}
                    />
                  )}
                  {search.phase === "done" && (
                    <ResultsSection search={search} onOpenSplit={setSelectedSplit} onRerun={handleRerun} />
                  )}
                </div>
              </motion.div>
            ) : (
              <EmptyHint />
            )}
          </div>
        </section>

        <StatsBand />

        <RoutesGallery
          onRunPreset={(id) => {
            const preset = PRESETS.find((p) => p.id === id);
            if (preset) handlePreset(preset);
          }}
        />

        <WhySplits />

        <HowItWorks />

        <Faq />
      </main>

      <SiteFooter onRunScenario={handleScenario} />

      {search.result && search.params && (
        <SplitDrawer
          split={selectedSplit}
          direct={search.result.direct}
          params={search.params}
          stats={search.result.stats}
          onClose={() => setSelectedSplit(null)}
        />
      )}
    </div>
  );
}
