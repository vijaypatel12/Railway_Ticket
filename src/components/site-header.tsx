"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Sun,
  TrainFront,
  UserRound,
  X,
} from "lucide-react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
} from "framer-motion";
import { toast } from "sonner";
import { USE_MOCK } from "@/lib/api/client";
import { getFirstName, getInitials } from "@/lib/format";
import { useAuth } from "@/features/auth/use-auth";
import { useAuthModal } from "@/features/auth/auth-modal-provider";
import { cn } from "@/lib/utils";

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
    <motion.button
      type="button"
      whileTap={{ scale: 0.92 }}
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      className="grid size-9 shrink-0 place-items-center rounded-full border border-border bg-card/90 text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
      aria-label="Toggle dark mode"
    >
      <Sun className="hidden size-4 dark:block" aria-hidden="true" />
      <Moon className="size-4 dark:hidden" aria-hidden="true" />
    </motion.button>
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

function ScrollRailProgress() {
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  if (reduced) return null;

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] origin-left bg-gradient-to-r from-primary via-success to-warning opacity-85"
    />
  );
}

function HeaderAuthControls() {
  const { user, loading, logout } = useAuth();
  const { openAuthModal } = useAuthModal();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [menuOpen]);

  if (loading) {
    return (
      <span
        className="shimmer hidden h-9 w-28 rounded-full border border-border/60 bg-secondary/50 sm:block"
        aria-hidden="true"
      />
    );
  }

  if (user) {
    const firstName = getFirstName(user.name);
    const initials = getInitials(user.name);

    return (
      <div ref={menuRef} className="relative hidden sm:block">
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          className={cn(
            "inline-flex h-9 items-center gap-2 rounded-full border bg-card/95 pl-1 pr-2.5 text-[13px] font-medium transition-all",
            menuOpen
              ? "border-primary/50 ring-2 ring-primary/15"
              : "border-border hover:border-primary/40"
          )}
        >
          <span className="grid size-7 place-items-center rounded-full bg-primary/15 font-mono text-[11px] font-bold text-primary">
            {initials || <UserRound className="size-3.5" aria-hidden="true" />}
          </span>
          <span className="max-w-[100px] truncate">{firstName}</span>
          <ChevronDown
            className={cn(
              "size-3.5 text-muted-foreground transition-transform duration-200",
              menuOpen && "rotate-180 text-foreground"
            )}
            aria-hidden="true"
          />
        </button>

        <AnimatePresence>
          {menuOpen && (
            <motion.div
              role="menu"
              initial={{ opacity: 0, y: 6, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.97 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
              className="absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-border bg-card p-1.5 shadow-[0_18px_48px_-16px_rgba(10,26,42,0.3)]"
            >
              <div className="border-b border-border/60 px-3 py-2.5">
                <p className="truncate text-[13px] font-semibold text-foreground">{user.name}</p>
                <p className="truncate font-mono text-[11px] text-muted-foreground">{user.email}</p>
                <p className="font-mono text-[10.5px] text-muted-foreground/80">+91 {user.mobile}</p>
              </div>
              <div className="py-1">
                <Link
                  role="menuitem"
                  href="/profile"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-foreground transition-colors hover:bg-secondary/75"
                >
                  <LayoutDashboard className="size-4 text-primary" aria-hidden="true" />
                  Dashboard &amp; Saved Trips
                </Link>
                <Link
                  role="menuitem"
                  href="/trains"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-foreground transition-colors hover:bg-secondary/75"
                >
                  <TrainFront className="size-4 text-primary" aria-hidden="true" />
                  Search Trains &amp; Fares
                </Link>
              </div>
              <div className="border-t border-border/60 pt-1">
                <button
                  role="menuitem"
                  type="button"
                  disabled={logout.isPending}
                  onClick={async () => {
                    await logout.mutateAsync();
                    setMenuOpen(false);
                    toast.success("Logged out.");
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold text-danger transition-colors hover:bg-danger/10 disabled:opacity-60"
                >
                  <LogOut className="size-4" aria-hidden="true" />
                  {logout.isPending ? "Logging out…" : "Log out"}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className="hidden items-center gap-1.5 sm:flex">
      <Link
        href="/profile"
        className="inline-flex h-9 items-center rounded-full px-3 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-secondary/70 hover:text-foreground"
      >
        Dashboard
      </Link>
      <motion.button
        type="button"
        whileTap={{ scale: 0.96 }}
        onClick={() => openAuthModal("login")}
        className="inline-flex h-9 items-center rounded-full border border-border bg-card/90 px-3.5 text-[13px] font-semibold text-foreground transition-colors hover:border-primary/45 hover:bg-accent/55"
      >
        Login
      </motion.button>
      <motion.button
        type="button"
        whileTap={{ scale: 0.96 }}
        onClick={() => openAuthModal("signup")}
        className="cta-sheen inline-flex h-9 items-center rounded-full bg-primary px-4 text-[13px] font-semibold text-primary-foreground shadow-[0_8px_22px_-10px_var(--primary)] transition-[filter] hover:brightness-110"
      >
        Sign Up
      </motion.button>
    </div>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const { user, logout } = useAuth();
  const { openAuthModal } = useAuthModal();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/82 backdrop-blur-xl">
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
        <Link
          href={isHome ? "#top" : "/"}
          onClick={() => setMobileOpen(false)}
          className="group flex min-w-0 shrink items-center gap-2"
          aria-label="Book_Ticket_App home"
        >
          <LogoMark className="size-7 shrink-0 transition-transform duration-300 group-hover:scale-105" />
          <span className="truncate font-display text-[14.5px] font-semibold tracking-tight sm:text-[15px]">
            Book_Ticket_App
          </span>
        </Link>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Link
            href="/trains"
            className={cn(
              "inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-full border px-3 text-[12.5px] font-semibold transition-all sm:px-3.5 sm:text-[13px]",
              pathname === "/trains"
                ? "border-primary/45 bg-accent text-accent-foreground"
                : "border-[#114b9e]/30 bg-[#e8f1ff] text-[#0f3f88] hover:brightness-95 dark:border-sky-400/35 dark:bg-sky-500/20 dark:text-sky-200"
            )}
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

      <ScrollRailProgress />

      {/* Mobile navigation drawer (< 640px) */}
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
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      openAuthModal("login");
                    }}
                    className="flex h-10 items-center justify-center rounded-xl border border-border bg-background text-[13px] font-semibold"
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      openAuthModal("signup");
                    }}
                    className="flex h-10 items-center justify-center rounded-xl bg-primary text-[13px] font-semibold text-primary-foreground"
                  >
                    Sign Up
                  </button>
                </div>
              )}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
