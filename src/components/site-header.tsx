"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { LogOut, Moon, Sun, UserRound } from "lucide-react";
import { motion } from "framer-motion";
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
      className="hidden items-center gap-2 rounded-full border border-warning/35 bg-warning/10 px-3 py-1 text-[11px] font-semibold tracking-wide text-warning sm:inline-flex"
      title="The mock layer is active — all availability data is simulated. No live IRCTC inventory is read."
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
    return <span className="h-9 w-24 rounded-full bg-secondary/60" aria-hidden="true" />;
  }

  if (user) {
    const firstName = getFirstName(user.name);
    const initials = getInitials(user.name);

    return (
      <div className="flex items-center gap-2">
        <Link
          href="/profile"
          className="inline-flex h-9 items-center gap-2 rounded-full border border-border bg-card pl-1 pr-3 text-[13px] font-medium transition-colors hover:border-primary/40"
          title={`Open Profile & My Transactions (${user.name})`}
        >
          <span className="grid size-7 place-items-center rounded-full bg-primary/15 font-mono text-[11px] font-bold text-primary">
            {initials || <UserRound className="size-3.5" aria-hidden="true" />}
          </span>
          <span className="hidden max-w-[110px] truncate sm:inline">{firstName}</span>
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
    <div className="flex items-center gap-1.5">
      <Link
        href="/profile"
        className="hidden h-9 items-center rounded-full border border-border bg-card px-3 text-[13px] font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-accent/50 sm:inline-flex"
      >
        Profile
      </Link>
      <Link
        href="/login"
        className="inline-flex h-9 items-center rounded-full border border-border bg-card px-3 text-[12.5px] font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-accent/50 sm:px-3.5 sm:text-[13px]"
      >
        Login
      </Link>
      <Link
        href="/signup"
        className="inline-flex h-9 items-center rounded-full bg-primary px-3 text-[12.5px] font-semibold text-primary-foreground shadow-[0_8px_20px_-10px_var(--primary)] transition-[filter] hover:brightness-110 sm:px-3.5 sm:text-[13px]"
      >
        Sign Up
      </Link>
    </div>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const isHome = pathname === "/";

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/75 backdrop-blur-xl">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
        <Link
          href={isHome ? "#top" : "/"}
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
          <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
            <SimulatedDataBadge />
          </motion.div>
          <HeaderAuthControls />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
