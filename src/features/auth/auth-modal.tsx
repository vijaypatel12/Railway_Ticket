"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ShieldCheck, Sparkles, TrainFront, X } from "lucide-react";
import type { SafeUser } from "@/lib/auth-schemas";
import { AuthForm, type AuthTab } from "./auth-form";

function ModalRouteGraphic() {
  const reduced = useReducedMotion();

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/12 bg-white/[0.05] p-4 backdrop-blur-sm">
      <div className="mb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-emerald-200/80">
        <span>Split Pass</span>
        <span className="inline-flex items-center gap-1.5 text-amber-300">
          <span className="dot-breathe size-1.5 rounded-full bg-amber-300" aria-hidden="true" />
          Live Route
        </span>
      </div>

      <svg viewBox="0 0 280 96" className="h-auto w-full" aria-hidden="true">
        {/* Direct faint dotted line */}
        <path
          d="M 22 62 Q 140 50 258 62"
          fill="none"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="1.5"
          strokeDasharray="2 7"
        />

        {/* Curved split legs */}
        <path
          id="modal-leg-path"
          d="M 22 62 Q 82 28 140 30 Q 198 32 258 62"
          fill="none"
          stroke="url(#modal-route-grad)"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Animated travelling glow train pulse */}
        {!reduced && (
          <circle r="5" fill="#5eead4" style={{ filter: "drop-shadow(0 0 6px #5eead4)" }}>
            <animateMotion
              dur="4.2s"
              repeatCount="indefinite"
              path="M 22 62 Q 82 28 140 30 Q 198 32 258 62"
            />
          </circle>
        )}

        {/* Origin & destination */}
        <circle cx="22" cy="62" r="5" fill="#f8fafc" />
        <circle cx="258" cy="62" r="5" fill="#5eead4" />

        {/* Junction */}
        <circle cx="140" cy="30" r="11" fill="none" stroke="rgba(251,191,36,0.45)" strokeWidth="1.2" className="pulse-ring" />
        <circle cx="140" cy="30" r="5.5" fill="#fbbf24" />

        {/* Station codes */}
        <text x="22" y="83" textAnchor="middle" fill="rgba(248,250,252,0.85)" fontSize="11" fontFamily="monospace" fontWeight="600">
          BPL
        </text>
        <text x="140" y="15" textAnchor="middle" fill="#fcd34d" fontSize="11" fontFamily="monospace" fontWeight="700">
          NK
        </text>
        <text x="258" y="83" textAnchor="middle" fill="rgba(94,234,212,0.95)" fontSize="11" fontFamily="monospace" fontWeight="600">
          CSMT
        </text>

        <defs>
          <linearGradient id="modal-route-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#94a3b8" />
            <stop offset="50%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#2dd4bf" />
          </linearGradient>
        </defs>
      </svg>

      <div className="mt-2 flex items-center justify-between border-t border-dashed border-white/15 pt-2.5 font-mono text-[10px] text-white/65">
        <span>12138 · Punjab Mail</span>
        <span className="text-emerald-300 font-semibold">CNF + CNF</span>
      </div>
    </div>
  );
}

export function AuthModal({
  open,
  tab,
  onOpenChange,
  onTabChange,
  onSuccess,
}: {
  open: boolean;
  tab: AuthTab;
  onOpenChange: (open: boolean) => void;
  onTabChange: (tab: AuthTab) => void;
  onSuccess?: (user: SafeUser) => void;
}) {
  const reduced = useReducedMotion();

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <DialogPrimitive.Portal forceMount>
            {/* Backdrop */}
            <DialogPrimitive.Overlay forceMount asChild>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduced ? 0.05 : 0.22 }}
                className="fixed inset-0 z-50 bg-[#061221]/55 backdrop-blur-md dark:bg-black/70"
              />
            </DialogPrimitive.Overlay>

            {/* Centered container */}
            <div
              data-lenis-prevent
              onClick={(e) => {
                if (e.target === e.currentTarget) onOpenChange(false);
              }}
              className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-3 sm:p-6"
            >
              <DialogPrimitive.Content forceMount asChild>
                <motion.div
                  initial={
                    reduced
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.93, y: 20 }
                  }
                  animate={
                    reduced
                      ? { opacity: 1 }
                      : { opacity: 1, scale: 1, y: 0 }
                  }
                  exit={
                    reduced
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.95, y: 12 }
                  }
                  transition={
                    reduced
                      ? { duration: 0.08 }
                      : { type: "spring", stiffness: 290, damping: 26, mass: 0.85 }
                  }
                  className="relative my-auto grid w-full max-w-[820px] overflow-hidden rounded-[26px] border border-border/80 bg-card shadow-[0_32px_90px_-24px_rgba(6,18,33,0.65)] focus:outline-none md:grid-cols-[0.88fr_1.12fr]"
                >
                  <DialogPrimitive.Title className="sr-only">
                    {tab === "login" ? "Login to Book_Ticket_App" : "Create your Book_Ticket_App account"}
                  </DialogPrimitive.Title>
                  <DialogPrimitive.Description className="sr-only">
                    Sign in or sign up using your Gmail, mobile number, and password.
                  </DialogPrimitive.Description>

                  {/* Left boarding-pass rail panel (desktop / tablet) */}
                  <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-[#071929] via-[#0c2d3a] to-[#0b4b48] p-6 text-white md:flex">
                    {/* Subtle dot grid texture */}
                    <div
                      className="pointer-events-none absolute inset-0 opacity-[0.14]"
                      style={{
                        backgroundImage:
                          "radial-gradient(circle, rgba(255,255,255,0.65) 1px, transparent 1px)",
                        backgroundSize: "18px 18px",
                      }}
                      aria-hidden="true"
                    />
                    {/* Ambient glow orbs */}
                    <div
                      className="pointer-events-none absolute -left-16 -top-16 size-48 rounded-full bg-teal-400/20 blur-3xl"
                      aria-hidden="true"
                    />
                    <div
                      className="pointer-events-none absolute -bottom-20 -right-12 size-52 rounded-full bg-amber-400/15 blur-3xl"
                      aria-hidden="true"
                    />

                    {/* Ticket perforation notches along right edge */}
                    <span
                      className="pointer-events-none absolute -right-3 top-1/2 hidden size-6 -translate-y-1/2 rounded-full bg-card md:block"
                      aria-hidden="true"
                    />
                    <div
                      className="pointer-events-none absolute inset-y-6 right-0 border-r border-dashed border-white/20"
                      aria-hidden="true"
                    />

                    <div className="relative z-10">
                      <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-teal-200 backdrop-blur-sm">
                        <TrainFront className="size-3.5" aria-hidden="true" />
                        Book_Ticket_App
                      </div>

                      <h3 className="mt-5 font-display text-[1.65rem] font-bold leading-[1.12] tracking-tight text-white">
                        One journey.
                        <br />
                        Two legs.{" "}
                        <span className="text-teal-300">Saved trips.</span>
                      </h3>
                      <p className="mt-2.5 text-[12.5px] leading-relaxed text-slate-200/80">
                        Unlock saved passengers, E-pantry history, split-ticket alerts, and instant
                        dashboard access — right where you left off.
                      </p>
                    </div>

                    <div className="relative z-10 my-5">
                      <ModalRouteGraphic />
                    </div>

                    <ul className="relative z-10 space-y-2 text-[11.5px] text-slate-200/85">
                      <li className="flex items-center gap-2">
                        <ShieldCheck className="size-3.5 shrink-0 text-teal-300" aria-hidden="true" />
                        <span>scrypt password hashing &amp; HttpOnly sessions</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Sparkles className="size-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                        <span>We never ask for your IRCTC password</span>
                      </li>
                    </ul>
                  </div>

                  {/* Right form panel */}
                  <div className="relative flex flex-col bg-card p-5 sm:p-7">
                    {/* Mobile top strip */}
                    <div className="mb-4 flex items-center gap-2 md:hidden">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-accent px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-accent-foreground">
                        <TrainFront className="size-3" aria-hidden="true" />
                        Boarding Pass
                      </span>
                    </div>

                    {/* Close button */}
                    <DialogPrimitive.Close
                      aria-label="Close login popup"
                      className="absolute right-4 top-4 grid size-9 place-items-center rounded-full border border-border/80 bg-background/80 text-muted-foreground transition-all hover:rotate-90 hover:border-foreground/30 hover:bg-secondary hover:text-foreground"
                    >
                      <X className="size-4" aria-hidden="true" />
                    </DialogPrimitive.Close>

                    <AuthForm
                      tab={tab}
                      onTabChange={onTabChange}
                      onSuccess={(user) => {
                        onSuccess?.(user);
                        onOpenChange(false);
                      }}
                      idPrefix="popup"
                    />
                  </div>
                </motion.div>
              </DialogPrimitive.Content>
            </div>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
}
