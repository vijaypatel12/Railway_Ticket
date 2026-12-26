"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  TrainFront,
  User,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { HeroRoute } from "@/components/hero-route";
import { cn } from "@/lib/utils";
import { getFirstName, getInitials } from "@/lib/format";
import { AuthRequestError, useAuth } from "./use-auth";

type AuthTab = "login" | "signup";

interface FieldErrors {
  name?: string;
  email?: string;
  mobile?: string;
  password?: string;
  confirmPassword?: string;
  identifier?: string;
}

function passwordChecks(password: string) {
  return {
    length: password.length >= 8,
    letter: /[a-zA-Z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[^a-zA-Z0-9]/.test(password),
  };
}

function firstError(map?: Record<string, string[] | undefined>): FieldErrors {
  if (!map) return {};
  return {
    name: map.name?.[0],
    email: map.email?.[0],
    mobile: map.mobile?.[0],
    password: map.password?.[0],
    confirmPassword: map.confirmPassword?.[0],
    identifier: map.identifier?.[0],
  };
}

/* ---- Shared input shell -------------------------------------------------- */

function InputField({
  id,
  label,
  icon: Icon,
  error,
  prefix,
  trailing,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
  icon: typeof Mail;
  error?: string;
  prefix?: string;
  trailing?: React.ReactNode;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground"
      >
        {label}
      </label>
      <div className="relative flex items-center">
        <Icon
          className="pointer-events-none absolute left-3.5 size-4 text-muted-foreground/70"
          aria-hidden="true"
        />
        {prefix && (
          <span className="pointer-events-none absolute left-10 border-r border-border pr-2.5 font-mono text-[13px] font-medium text-muted-foreground">
            {prefix}
          </span>
        )}
        <input
          id={id}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn(
            "h-11 w-full rounded-xl border bg-card text-sm font-medium text-foreground placeholder:font-normal placeholder:text-muted-foreground/60",
            "transition-shadow focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            prefix ? "pl-[4.7rem]" : "pl-10",
            trailing ? "pr-11" : "pr-3.5",
            error ? "border-danger/60 focus-visible:ring-danger/40" : "border-input hover:border-foreground/25",
            props.disabled && "opacity-60",
            className
          )}
          {...props}
        />
        {trailing && <div className="absolute right-1.5">{trailing}</div>}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-[11.5px] font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function PasswordToggle({
  visible,
  onToggle,
  label,
}: {
  visible: boolean;
  onToggle: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={visible ? `Hide ${label}` : `Show ${label}`}
      className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
    >
      {visible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
    </button>
  );
}

/* ---- Main component ------------------------------------------------------ */

export function AuthScreen({ initialTab = "login" }: { initialTab?: AuthTab }) {
  const router = useRouter();
  const reduced = useReducedMotion();
  const { user, login, signup, logout } = useAuth();

  const [tab, setTab] = useState<AuthTab>(initialTab);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  // Login fields
  const [identifier, setIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPwd, setShowLoginPwd] = useState(false);

  // Sign up / create account fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showSignupPwd, setShowSignupPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);

  const checks = passwordChecks(signupPassword);
  const strengthScore =
    Number(checks.length) + Number(checks.letter) + Number(checks.number) + Number(checks.special);

  const switchTab = (next: AuthTab) => {
    setTab(next);
    setFormError(null);
    setFieldErrors({});
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const errs: FieldErrors = {};
    if (!identifier.trim()) errs.identifier = "Enter your email address or mobile number.";
    if (!loginPassword) errs.password = "Enter your password.";
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});

    try {
      const signedIn = await login.mutateAsync({
        identifier: identifier.trim(),
        password: loginPassword,
      });
      toast.success(`Welcome back, ${getFirstName(signedIn.name)}!`);
      router.push("/");
      router.refresh();
    } catch (err) {
      if (err instanceof AuthRequestError) {
        setFormError(err.message);
        setFieldErrors(firstError(err.fieldErrors));
      } else {
        setFormError("Could not reach the server. Please try again.");
      }
    }
  };

  const handleSignup = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const errs: FieldErrors = {};
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanMobile = mobile.replace(/\D/g, "");

    if (cleanName.length < 2) errs.name = "Enter your full name (at least 2 characters).";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      errs.email = "Enter a valid Gmail or email address.";
    }
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      errs.mobile = "Enter a valid 10-digit Indian mobile number.";
    }
    if (signupPassword.length < 8) {
      errs.password = "Password must be at least 8 characters.";
    } else if (!checks.letter || !checks.number) {
      errs.password = "Include at least one letter and one number.";
    }
    if (confirmPassword !== signupPassword) {
      errs.confirmPassword = "Passwords do not match.";
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});

    try {
      const created = await signup.mutateAsync({
        name: cleanName,
        email: cleanEmail,
        mobile: cleanMobile,
        password: signupPassword,
        confirmPassword,
      });
      toast.success(`Account created! Welcome, ${getFirstName(created.name)}.`);
      router.push("/");
      router.refresh();
    } catch (err) {
      if (err instanceof AuthRequestError) {
        setFormError(err.message);
        setFieldErrors(firstError(err.fieldErrors));
      } else {
        setFormError("Could not create your account right now. Please try again.");
      }
    }
  };

  const busy = login.isPending || signup.isPending;

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader />

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-8 sm:px-6 sm:py-12">
        <div className="grid w-full items-center gap-8 lg:grid-cols-[1.08fr_minmax(0,460px)] lg:gap-12">
          {/* ---------------- Left brand & context panel ---------------- */}
          <section className="hidden lg:block" aria-label="About your account">
            <Link
              href="/"
              className="mb-8 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Back to train search
            </Link>

            <p className="mb-3 flex items-center gap-2 font-mono text-[10.5px] font-medium uppercase tracking-[0.26em] text-muted-foreground">
              <span className="dot-breathe inline-block size-1.5 rounded-full bg-success" aria-hidden="true" />
              Book_Ticket_App Account
            </p>
            <h1 className="text-balance font-display text-4xl font-bold leading-[1.08] tracking-tight xl:text-[2.75rem]">
              One journey. Two legs.{" "}
              <span className="text-success">Your trips saved.</span>
            </h1>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted-foreground">
              Sign in or create an account with your name, Gmail, mobile number, and password to
              keep your rail searches and preferences in one place.
            </p>

            <div className="mt-8 max-w-lg rounded-[22px] border border-border/70 bg-card/65 p-5 backdrop-blur">
              <HeroRoute className="h-auto w-full" />
            </div>

            <ul className="mt-7 space-y-3 text-[13.5px] text-muted-foreground">
              {[
                { icon: TrainFront, text: "Fast login using either your email or 10-digit mobile number" },
                { icon: ShieldCheck, text: "Passwords hashed with scrypt & HttpOnly session cookies" },
                { icon: Sparkles, text: "Read-only companion — we never ask for your IRCTC password" },
              ].map((item) => (
                <li key={item.text} className="flex items-start gap-2.5">
                  <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
                    <item.icon className="size-3.5" aria-hidden="true" />
                  </span>
                  <span>{item.text}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* ---------------- Right auth card ---------------- */}
          <motion.section
            initial={reduced ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 220, damping: 26 }}
            aria-label={tab === "login" ? "Login form" : "Create account form"}
            className="mx-auto w-full max-w-[460px] rounded-[24px] border border-border/70 bg-card/90 p-5 shadow-lift backdrop-blur-xl sm:p-7"
          >
            <Link
              href="/"
              className="mb-4 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-muted-foreground transition-colors hover:text-foreground lg:hidden"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Back to search
            </Link>

            {user ? (
              <div className="py-4 text-center">
                <div className="mx-auto grid size-14 place-items-center rounded-full border border-success/35 bg-success/12 font-display text-xl font-bold text-success">
                  {getInitials(user.name)}
                </div>
                <h2 className="mt-4 font-display text-xl font-semibold tracking-tight">
                  You&apos;re signed in
                </h2>
                <p className="mt-1 text-sm font-medium">{user.name}</p>
                <p className="mt-0.5 font-mono text-xs text-muted-foreground">{user.email}</p>
                <p className="font-mono text-xs text-muted-foreground">+91 {user.mobile}</p>
                <div className="mt-6 flex flex-col gap-2.5">
                  <Link
                    href="/"
                    className="flex h-11 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground shadow-[0_10px_24px_-10px_var(--primary)] transition-[filter] hover:brightness-110"
                  >
                    Go to train search
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    disabled={logout.isPending}
                    onClick={async () => {
                      await logout.mutateAsync();
                      toast.success("Logged out.");
                    }}
                    className="h-11 rounded-xl border border-border bg-card text-sm font-medium text-foreground transition-colors hover:bg-secondary/60 disabled:opacity-60"
                  >
                    {logout.isPending ? "Logging out…" : "Log out"}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="mb-5">
                  <h2 className="font-display text-2xl font-bold tracking-tight">
                    {tab === "login" ? "Welcome back" : "Create account"}
                  </h2>
                  <p className="mt-1 text-[13.5px] text-muted-foreground">
                    {tab === "login"
                      ? "Log in with your email or mobile number."
                      : "Enter your details below to sign up in seconds."}
                  </p>
                </div>

                {/* Tab switcher */}
                <div
                  role="tablist"
                  aria-label="Authentication mode"
                  className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-secondary/80 p-1"
                >
                  {(
                    [
                      { id: "login", label: "Login" },
                      { id: "signup", label: "Sign Up" },
                    ] as const
                  ).map((item) => {
                    const active = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => switchTab(item.id)}
                        className={cn(
                          "relative rounded-lg px-3 py-2 text-[13.5px] font-semibold transition-colors",
                          active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {active && (
                          <motion.span
                            layoutId="auth-tab-pill"
                            className="absolute inset-0 rounded-lg bg-card shadow-sm ring-1 ring-border"
                            transition={{ type: "spring", stiffness: 320, damping: 28 }}
                          />
                        )}
                        <span className="relative z-10">{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="mb-4 rounded-xl border border-danger/35 bg-danger/10 px-3.5 py-2.5 text-[12.5px] font-medium text-danger"
                  >
                    {formError}
                  </div>
                )}

                <AnimatePresence mode="wait" initial={false}>
                  {tab === "login" ? (
                    <motion.form
                      key="login-form"
                      onSubmit={handleLogin}
                      noValidate
                      initial={reduced ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduced ? undefined : { opacity: 0, y: -8 }}
                      transition={{ duration: 0.18 }}
                      className="space-y-4"
                    >
                      <InputField
                        id="login-identifier"
                        name="identifier"
                        type="text"
                        autoComplete="username"
                        label="Gmail / Email or Mobile"
                        icon={Mail}
                        placeholder="you@gmail.com or 9876543210"
                        value={identifier}
                        disabled={busy}
                        error={fieldErrors.identifier}
                        onChange={(e) => {
                          setIdentifier(e.target.value);
                          setFieldErrors((f) => ({ ...f, identifier: undefined }));
                        }}
                      />

                      <InputField
                        id="login-password"
                        name="password"
                        type={showLoginPwd ? "text" : "password"}
                        autoComplete="current-password"
                        label="Password"
                        icon={Lock}
                        placeholder="Enter your password"
                        value={loginPassword}
                        disabled={busy}
                        error={fieldErrors.password}
                        onChange={(e) => {
                          setLoginPassword(e.target.value);
                          setFieldErrors((f) => ({ ...f, password: undefined }));
                        }}
                        trailing={
                          <PasswordToggle
                            visible={showLoginPwd}
                            onToggle={() => setShowLoginPwd((v) => !v)}
                            label="password"
                          />
                        }
                      />

                      <button
                        type="submit"
                        disabled={busy}
                        className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-[14.5px] font-semibold text-primary-foreground shadow-[0_10px_24px_-10px_var(--primary)] transition-[filter,opacity] hover:brightness-110 disabled:cursor-progress disabled:opacity-80"
                      >
                        {login.isPending ? (
                          <>
                            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                            Logging in…
                          </>
                        ) : (
                          <>
                            Login
                            <ArrowRight className="size-4" aria-hidden="true" />
                          </>
                        )}
                      </button>

                      <p className="pt-1 text-center text-[13px] text-muted-foreground">
                        Don&apos;t have an account?{" "}
                        <button
                          type="button"
                          onClick={() => switchTab("signup")}
                          className="font-semibold text-primary underline-offset-4 hover:underline"
                        >
                          Create account
                        </button>
                      </p>
                    </motion.form>
                  ) : (
                    <motion.form
                      key="signup-form"
                      onSubmit={handleSignup}
                      noValidate
                      initial={reduced ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduced ? undefined : { opacity: 0, y: -8 }}
                      transition={{ duration: 0.18 }}
                      className="space-y-3.5"
                    >
                      <InputField
                        id="signup-name"
                        name="name"
                        type="text"
                        autoComplete="name"
                        label="Full Name"
                        icon={User}
                        placeholder="e.g. Rahul Sharma"
                        value={name}
                        disabled={busy}
                        error={fieldErrors.name}
                        onChange={(e) => {
                          setName(e.target.value);
                          setFieldErrors((f) => ({ ...f, name: undefined }));
                        }}
                      />

                      <InputField
                        id="signup-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        label="Gmail / Email"
                        icon={Mail}
                        placeholder="you@gmail.com"
                        value={email}
                        disabled={busy}
                        error={fieldErrors.email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          setFieldErrors((f) => ({ ...f, email: undefined }));
                        }}
                      />

                      <InputField
                        id="signup-mobile"
                        name="mobile"
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        label="Mobile Number"
                        icon={Phone}
                        prefix="+91"
                        placeholder="9876543210"
                        maxLength={10}
                        value={mobile}
                        disabled={busy}
                        error={fieldErrors.mobile}
                        onChange={(e) => {
                          setMobile(e.target.value.replace(/\D/g, "").slice(0, 10));
                          setFieldErrors((f) => ({ ...f, mobile: undefined }));
                        }}
                      />

                      <div>
                        <InputField
                          id="signup-password"
                          name="password"
                          type={showSignupPwd ? "text" : "password"}
                          autoComplete="new-password"
                          label="Password"
                          icon={Lock}
                          placeholder="Min 8 characters (letters + numbers)"
                          value={signupPassword}
                          disabled={busy}
                          error={fieldErrors.password}
                          onChange={(e) => {
                            setSignupPassword(e.target.value);
                            setFieldErrors((f) => ({ ...f, password: undefined }));
                          }}
                          trailing={
                            <PasswordToggle
                              visible={showSignupPwd}
                              onToggle={() => setShowSignupPwd((v) => !v)}
                              label="password"
                            />
                          }
                        />
                        {signupPassword.length > 0 && (
                          <div className="mt-2 space-y-1.5">
                            <div className="grid grid-cols-4 gap-1" aria-hidden="true">
                              {[1, 2, 3, 4].map((level) => (
                                <span
                                  key={level}
                                  className={cn(
                                    "h-1 rounded-full transition-colors",
                                    strengthScore >= level
                                      ? strengthScore <= 2
                                        ? "bg-warning"
                                        : "bg-success"
                                      : "bg-muted"
                                  )}
                                />
                              ))}
                            </div>
                            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                              {[
                                { ok: checks.length, label: "8+ chars" },
                                { ok: checks.letter, label: "1 letter" },
                                { ok: checks.number, label: "1 number" },
                              ].map((c) => (
                                <span
                                  key={c.label}
                                  className={cn("inline-flex items-center gap-1", c.ok && "text-success font-medium")}
                                >
                                  <Check className={cn("size-3", !c.ok && "opacity-35")} aria-hidden="true" />
                                  {c.label}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      <InputField
                        id="signup-confirm-password"
                        name="confirmPassword"
                        type={showConfirmPwd ? "text" : "password"}
                        autoComplete="new-password"
                        label="Confirm Password"
                        icon={Lock}
                        placeholder="Re-enter your password"
                        value={confirmPassword}
                        disabled={busy}
                        error={fieldErrors.confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          setFieldErrors((f) => ({ ...f, confirmPassword: undefined }));
                        }}
                        trailing={
                          <PasswordToggle
                            visible={showConfirmPwd}
                            onToggle={() => setShowConfirmPwd((v) => !v)}
                            label="confirm password"
                          />
                        }
                      />

                      <button
                        type="submit"
                        disabled={busy}
                        className="mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-[14.5px] font-semibold text-primary-foreground shadow-[0_10px_24px_-10px_var(--primary)] transition-[filter,opacity] hover:brightness-110 disabled:cursor-progress disabled:opacity-80"
                      >
                        {signup.isPending ? (
                          <>
                            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                            Creating account…
                          </>
                        ) : (
                          <>
                            Create account
                            <ArrowRight className="size-4" aria-hidden="true" />
                          </>
                        )}
                      </button>

                      <p className="pt-1 text-center text-[13px] text-muted-foreground">
                        Already have an account?{" "}
                        <button
                          type="button"
                          onClick={() => switchTab("login")}
                          className="font-semibold text-primary underline-offset-4 hover:underline"
                        >
                          Log in
                        </button>
                      </p>
                    </motion.form>
                  )}
                </AnimatePresence>
              </>
            )}
          </motion.section>
        </div>
      </main>
    </div>
  );
}
