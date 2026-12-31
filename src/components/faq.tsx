"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Eye, Gauge, ShieldCheck } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

/* Straight answers, in the same honest register as the rest of the app: what
   splitting is, what it costs, what it never does. The call-count and cache
   figures match the mock engine (118 stops → 5 calls, 45-second cache). */

const FAQS: { value: string; q: string; a: string }[] = [
  {
    value: "f1",
    q: "Is split ticketing legal?",
    a: "Yes. You hold two genuine, paid tickets for two journeys that happen to share a train. Indian Railways sells overlapping segments on the same service all the time — the agent just finds the pair that beats your waitlist.",
  },
  {
    value: "f2",
    q: "Do I ever change trains?",
    a: "No. Every split this site proposes is same-train: both legs carry the same train number. You change berths, not trains — your luggage stays with you, and at big junctions the halt runs anywhere from 5 to 42 minutes.",
  },
  {
    value: "f3",
    q: "What if availability changes before I book?",
    a: "It can, and the results say so: availability is a snapshot, not a promise. Every split card links out to IRCTC for the live word — re-check there before paying. Nothing here locks a seat.",
  },
  {
    value: "f4",
    q: "Does splitting cost more?",
    a: "Sometimes. Two short fares can sum a little above one long fare — ₹580 versus ₹495 on the Punjab Mail run. The comparison always shows both totals, so a guaranteed berth against a waitlist is your call, not a surprise.",
  },
  {
    value: "f5",
    q: "Why can't I book here?",
    a: "This build is a search-and-compare sandbox: no payments, no IRCTC login, no PNR. We surface the option; IRCTC takes the booking. That boundary is deliberate and it stays.",
  },
  {
    value: "f6",
    q: "Does the agent hammer IRCTC with requests?",
    a: "The opposite — that is the point of the route-graph approach: 118 stops collapse to about 5 availability calls, and identical searches are answered from a 45-second cache. Read-only, low-volume, polite.",
  },
];

export function Faq() {
  const reduced = useReducedMotion();

  return (
    <section
      id="faq"
      aria-labelledby="faq-title"
      className="mx-auto mt-12 w-full max-w-6xl scroll-mt-24 px-4 pb-4 sm:mt-16 sm:px-6"
      style={{ contentVisibility: "auto", containIntrinsicSize: "640px" }}
    >
      <div className="mb-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">Straight answers</p>
        <h2 id="faq-title" className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">
          Questions worth asking
        </h2>
        <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-muted-foreground">
          The honest version, before you ask anywhere else.
        </p>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-60px" }}
        transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 200, damping: 26 }}
        className="overflow-hidden rounded-[22px] border border-border/70 bg-card/70 backdrop-blur"
      >
        <Accordion type="single" collapsible defaultValue="f1" className="divide-y divide-border/60">
          {FAQS.map((f) => (
            <AccordionItem key={f.value} value={f.value} className="border-b-0">
              <AccordionTrigger className="px-4 py-4 font-display text-[14px] font-medium sm:px-6 sm:py-5 sm:text-[15px]">
                {f.q}
              </AccordionTrigger>
              <AccordionContent className="px-4 text-[13px] leading-relaxed text-muted-foreground sm:px-6">
                {f.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </motion.div>

      <div className="mt-4 flex justify-center">
        <p className="flex w-fit max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-full border border-border/70 bg-card/60 px-4 py-2 text-[11.5px] text-muted-foreground">
          <ShieldCheck className="size-3.5 shrink-0 text-primary/75" aria-hidden="true" />
          <Eye className="size-3.5 shrink-0 text-primary/75" aria-hidden="true" />
          <Gauge className="size-3.5 shrink-0 text-primary/75" aria-hidden="true" />
          <span>Read-only live data · optional saved account · honest empty states</span>
        </p>
      </div>
    </section>
  );
}
