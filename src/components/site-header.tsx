"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { LogOut, Menu, Moon, Sun, UserRound, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { USE_MOCK } from "@/lib/api/client";
import { getFirstName, getInitials } from "@/lib/format";
import { useAuth } from "@/features/auth/use-auth";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
      <path
        d="M5 24 C 10 10, 20 10, 27 20"
        className="stroke-success"
        strokeWidth="2.4"
        strokeLinecap="round"
        pathLength={1}
        strokeDasharray="0.55 0.45"
      />
      <circle cx="5" cy="24" r="3.2" className="fill-ink dark:fill-foreground" />
      <circle cx="27" cy="20" r="3.2" className="fill-success" />
      <circle cx="15.5" cy="13.2" r="2.6" className="fill-warning" />
    </svg>
  );
}

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      className="grid size-9 shrink-0 place-items-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground"
      aria-label="Toggle dark mode"
    >
      <Sun className="hidden size-4 dark:block" aria-hidden="true" />
      <Moon className="size-4 dark:hidden" aria-hidden="true" />
    </button>
  );
}

export function SimulatedDataBadge() {
  if (!USE_MOCK) return null;
  return (
    <span
      className="hidden items-center gap-2 rounded-full border border-warning/35 bg-warning/10 px-3 py-1 text-[11px] font-semibold tracking-wide text-warning lg:inline-flex"
      title="Mock layer flag is active."
    >
      <span className="dot-breathe inline-block size-1.5 rounded-full bg-warning" aria-hidden="true" />
      Simulated data
    </span>
  );
}

function HeaderAuthControls() {
  const pathname = usePathname();
  const { user, loading, logout } = useAuth();
  const onAuthPage = pathname === "/login" || pathname === "/signup";

  if (loading) {
    return <span className="hidden h-9 w-24 rounded-full bg-secondary/60 sm:block" aria-hidden="true" />;
  }

  if (user) {
    const firstName = getFirstName(user.name);
    const initials = getInitials(user.name);

    return (
      <div className="hidden items-center gap-2 sm:flex">
        <Link
          href="/profile"
          className="inline-flex h-9 items-center gap-2 rounded-full border border-border bg-card pl-1 pr-3 text-[13px] font-medium transition-colors hover:border-primary/40"
          title={`Dashboard & Saved Trips (${user.name})`}
        >
          <span className="grid size-7 place-items-center rounded-full bg-primary/15 font-mono text-[11px] font-bold text-primary">
            {initials || <UserRound className="size-3.5" aria-hidden="true" />}
          </span>
          <span className="max-w-[110px] truncate">{firstName}</span>
        </Link>
        <button
          type="button"
          onClick={async () => {
            await logout.mutateAsync();
            toast.success("Logged out.");
          }}
          disabled={logout.isPending}
          aria-label="Log out"
          title="Log out"
          className="grid size-9 shrink-0 place-items-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:border-danger/40 hover:text-danger disabled:opacity-60"
        >
          <LogOut className="size-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  if (onAuthPage) return null;

  return (
    <div className="hidden items-center gap-1.5 sm:flex">
      <Link
        href="/profile"
        className="inline-flex h-9 items-center rounded-full border border-border bg-card px-3 text-[13px] font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-accent/50"
      >
        Dashboard
      </Link>
      <Link
        href="/login"
        className="inline-flex h-9 items-center rounded-full border border-border bg-card px-3.5 text-[13px] font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-accent/50"
      >
        Login
      </Link>
      <Link
        href="/signup"
        className="inline-flex h-9 items-center rounded-full bg-primary px-3.5 text-[13px] font-semibold text-primary-foreground shadow-[0_8px_20px_-10px_var(--primary)] transition-[filter] hover:brightness-110"
      >
        Sign Up
      </Link>
    </div>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
        <Link
          href={isHome ? "#top" : "/"}
          onClick={() => setMobileOpen(false)}
          className="flex min-w-0 shrink items-center gap-2"
          aria-label="Book_Ticket_App home"
        >
          <LogoMark className="size-7 shrink-0" />
          <span className="truncate font-display text-[14.5px] font-semibold tracking-tight sm:text-[15px]">
            Book_Ticket_App
          </span>
        </Link>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          <Link
            href="/trains"
            className="inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-full border border-[#114b9e]/30 bg-[#e8f1ff] px-3 text-[12.5px] font-semibold text-[#0f3f88] transition-colors hover:brightness-95 dark:border-sky-400/35 dark:bg-sky-500/20 dark:text-sky-200 sm:px-3.5 sm:text-[13px]"
          >
            <span className="sm:hidden">Trains</span>
            <span className="hidden sm:inline">Trains &amp; Fares</span>
          </Link>

          <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
            <SimulatedDataBadge />
          </motion.div>

          <HeaderAuthControls />
          <ThemeToggle />

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            className="grid size-9 shrink-0 place-items-center rounded-full border border-border bg-card text-foreground sm:hidden"
          >
            {mobileOpen ? <X className="size-4" aria-hidden="true" /> : <Menu className="size-4" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer (< 640px) — keeps 320px screens completely uncluttered */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            aria-label="Mobile navigation"
            className="overflow-hidden border-t border-border/60 bg-card sm:hidden"
          >
            <div className="flex flex-col gap-1 p-3">
              <Link
                href="/"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3.5 py-2.5 text-[14px] font-medium hover:bg-secondary/60"
              >
                Home
              </Link>
              <Link
                href="/trains"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3.5 py-2.5 text-[14px] font-medium hover:bg-secondary/60"
              >
                Search Trains &amp; Fares
              </Link>
              <Link
                href="/profile"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3.5 py-2.5 text-[14px] font-medium hover:bg-secondary/60"
              >
                Dashboard &amp; Saved Trips
              </Link>
              <div className="my-1 border-t border-border/60" />
              {user ? (
                <>
                  <p className="px-3.5 py-1 text-[12px] text-muted-foreground">
                    Signed in as <strong className="text-foreground">{user.name}</strong>
                  </p>
                  <button
                    type="button"
                    onClick={async () => {
                      await logout.mutateAsync();
                      setMobileOpen(false);
                      toast.success("Logged out.");
                    }}
                    className="flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-left text-[14px] font-semibold text-danger hover:bg-danger/10"
                  >
                    <LogOut className="size-4" aria-hidden="true" />
                    Log Out
                  </button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="flex h-10 items-center justify-center rounded-xl border border-border bg-background text-[13px] font-semibold"
                  >
                    Login
                  </Link>
                  <Link
                    href="/signup"
                    onClick={() => setMobileOpen(false)}
                    className="flex h-10 items-center justify-center rounded-xl bg-primary text-[13px] font-semibold text-primary-foreground"
                  >
                    Sign Up
                  </Link>
                </div>
              )}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
