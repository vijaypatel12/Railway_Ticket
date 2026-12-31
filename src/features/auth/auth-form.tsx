"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  Sparkles,
  User,
} from "lucide-react";
import type { SafeUser } from "@/lib/auth-schemas";
import { cn } from "@/lib/utils";
import { getFirstName, getInitials } from "@/lib/format";
import { AuthRequestError, useAuth } from "./use-auth";

export type AuthTab = "login" | "signup";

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
    <div className="group">
      <label
        htmlFor={id}
        className="mb-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground transition-colors group-focus-within:text-primary"
      >
        <span>{label}</span>
      </label>
      <div className="relative flex items-center">
        <Icon
          className="pointer-events-none absolute left-3.5 size-4 text-muted-foreground/70 transition-colors group-focus-within:text-primary"
          aria-hidden="true"
        />
        {prefix && (
          <span className="pointer-events-none absolute left-10 border-r border-border pr-2.5 font-mono text-[12.5px] font-semibold text-muted-foreground">
            {prefix}
          </span>
        )}
        <input
          id={id}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn(
            "h-11 w-full rounded-xl border bg-background/70 text-[13.5px] font-medium text-foreground placeholder:font-normal placeholder:text-muted-foreground/60",
            "transition-all duration-200 focus:bg-card focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/70",
            prefix ? "pl-[4.7rem]" : "pl-10",
            trailing ? "pr-11" : "pr-3.5",
            error
              ? "border-danger/60 bg-danger/5 focus-visible:ring-danger/40"
              : "border-input hover:border-primary/40",
            props.disabled && "opacity-60",
            className
          )}
          {...props}
        />
        {trailing && <div className="absolute right-1.5">{trailing}</div>}
      </div>
      <AnimatePresence initial={false}>
        {error && (
          <motion.p
            id={`${id}-error`}
            role="alert"
            initial={{ opacity: 0, y: -4, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: -4, height: 0 }}
            transition={{ duration: 0.16 }}
            className="mt-1 flex items-center gap-1 overflow-hidden text-[11.5px] font-medium text-danger"
          >
            <AlertCircle className="size-3 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </motion.p>
        )}
      </AnimatePresence>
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

export function AuthForm({
  tab,
  onTabChange,
  onSuccess,
  idPrefix = "modal",
}: {
  tab: AuthTab;
  onTabChange: (tab: AuthTab) => void;
  onSuccess?: (user: SafeUser) => void;
  idPrefix?: string;
}) {
  const reduced = useReducedMotion();
  const { login, signup } = useAuth();

  const [formError, setFormError] = useState<string | null>(null);
  const [errorShake, setErrorShake] = useState(0);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [authedUser, setAuthedUser] = useState<{ user: SafeUser; kind: AuthTab } | null>(null);

  // Login fields
  const [identifier, setIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPwd, setShowLoginPwd] = useState(false);

  // Signup fields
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

  const strengthLabel =
    strengthScore <= 1 ? "Weak" : strengthScore === 2 ? "Fair" : strengthScore === 3 ? "Good" : "Strong";

  useEffect(() => {
    if (!authedUser) return;
    const timer = window.setTimeout(() => {
      onSuccess?.(authedUser.user);
    }, reduced ? 250 : 1050);
    return () => window.clearTimeout(timer);
  }, [authedUser, onSuccess, reduced]);

  const switchTab = (next: AuthTab) => {
    onTabChange(next);
    setFormError(null);
    setFieldErrors({});
  };

  const triggerError = (msg: string, fields?: FieldErrors) => {
    setFormError(msg);
    if (fields) setFieldErrors(fields);
    setErrorShake((s) => s + 1);
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const errs: FieldErrors = {};
    if (!identifier.trim()) errs.identifier = "Enter your email address or mobile number.";
    if (!loginPassword) errs.password = "Enter your password.";
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setErrorShake((s) => s + 1);
      return;
    }
    setFieldErrors({});

    try {
      const signedIn = await login.mutateAsync({
        identifier: identifier.trim(),
        password: loginPassword,
      });
      toast.success(`Welcome back, ${getFirstName(signedIn.name)}!`);
      setAuthedUser({ user: signedIn, kind: "login" });
    } catch (err) {
      if (err instanceof AuthRequestError) {
        triggerError(err.message, firstError(err.fieldErrors));
      } else {
        triggerError("Could not reach the server. Please try again.");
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
      setErrorShake((s) => s + 1);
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
      setAuthedUser({ user: created, kind: "signup" });
    } catch (err) {
      if (err instanceof AuthRequestError) {
        triggerError(err.message, firstError(err.fieldErrors));
      } else {
        triggerError("Could not create your account right now. Please try again.");
      }
    }
  };

  const busy = login.isPending || signup.isPending;

  if (authedUser) {
    return (
      <motion.div
        initial={reduced ? false : { opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 280, damping: 22 }}
        className="flex min-h-[320px] flex-col items-center justify-center py-8 text-center"
      >
        <div className="relative mb-5 grid size-20 place-items-center">
          {!reduced && (
            <>
              <motion.span
                initial={{ scale: 0.7, opacity: 0.7 }}
                animate={{ scale: 1.55, opacity: 0 }}
                transition={{ duration: 0.9, ease: "easeOut" }}
                className="absolute inset-0 rounded-full border-2 border-success/50"
                aria-hidden="true"
              />
              <motion.span
                initial={{ scale: 0.7, opacity: 0.5 }}
                animate={{ scale: 1.85, opacity: 0 }}
                transition={{ duration: 1.05, delay: 0.12, ease: "easeOut" }}
                className="absolute inset-0 rounded-full border border-success/35"
                aria-hidden="true"
              />
            </>
          )}
          <div className="grid size-20 place-items-center rounded-full border-2 border-success/40 bg-success/15 text-success shadow-lg shadow-success/20">
            <CheckCircle2 className="size-10" aria-hidden="true" />
          </div>
        </div>

        <motion.span
          initial={reduced ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="inline-flex items-center gap-1.5 rounded-full border border-success/35 bg-success/10 px-3 py-1 font-mono text-[10.5px] font-bold uppercase tracking-[0.2em] text-success"
        >
          <Sparkles className="size-3" aria-hidden="true" />
          {authedUser.kind === "login" ? "Boarding Verified" : "Pass Created"}
        </motion.span>

        <h3 className="mt-4 font-display text-2xl font-bold tracking-tight">
          Welcome, {getFirstName(authedUser.user.name)}!
        </h3>
        <p className="mt-1 text-[13.5px] text-muted-foreground">
          Taking you back to your journey…
        </p>

        <div className="mt-5 flex items-center gap-2.5 rounded-2xl border border-dashed border-border bg-secondary/45 px-4 py-2.5">
          <span className="grid size-8 place-items-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
            {getInitials(authedUser.user.name)}
          </span>
          <div className="text-left">
            <p className="text-[12.5px] font-semibold leading-tight">{authedUser.user.name}</p>
            <p className="font-mono text-[11px] text-muted-foreground">{authedUser.user.email}</p>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-5 pr-8">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={tab}
            initial={reduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
          >
            <h2 className="font-display text-[1.5rem] font-bold leading-tight tracking-tight sm:text-[1.65rem]">
              {tab === "login" ? "Welcome back" : "Create your pass"}
            </h2>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {tab === "login"
                ? "Sign in with your Gmail or 10-digit mobile number."
                : "Save searches, passengers, and split-ticket trips in one place."}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Animated sliding tab switcher */}
      <div
        role="tablist"
        aria-label="Authentication mode"
        className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-border/70 bg-secondary/75 p-1"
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
                "relative rounded-lg px-3 py-2 text-[13px] font-semibold transition-colors",
                active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {active && (
                <motion.span
                  layoutId={`${idPrefix}-auth-tab-pill`}
                  className="absolute inset-0 rounded-lg bg-card shadow-sm ring-1 ring-border/80"
                  transition={{ type: "spring", stiffness: 360, damping: 30 }}
                />
              )}
              <span className="relative z-10">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Error banner with gentle shake */}
      <AnimatePresence initial={false}>
        {formError && (
          <motion.div
            key={`err-${errorShake}`}
            role="alert"
            initial={reduced ? false : { opacity: 0, y: -6, x: 0 }}
            animate={
              reduced
                ? { opacity: 1 }
                : { opacity: 1, y: 0, x: [0, -6, 6, -4, 4, 0] }
            }
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.32 }}
            className="mb-4 flex items-start gap-2 rounded-xl border border-danger/35 bg-danger/10 px-3.5 py-2.5 text-[12.5px] font-medium text-danger"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{formError}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Form body */}
      <AnimatePresence mode="wait" initial={false}>
        {tab === "login" ? (
          <motion.form
            key="login-form"
            onSubmit={handleLogin}
            noValidate
            initial={reduced ? false : { opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduced ? undefined : { opacity: 0, x: 12 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="space-y-4"
          >
            <InputField
              id={`${idPrefix}-login-identifier`}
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
              id={`${idPrefix}-login-password`}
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

            <motion.button
              type="submit"
              disabled={busy}
              whileTap={reduced || busy ? undefined : { scale: 0.985 }}
              className="cta-sheen flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-[14px] font-semibold text-primary-foreground shadow-[0_12px_28px_-10px_var(--primary)] transition-[filter,opacity] hover:brightness-110 disabled:cursor-progress disabled:opacity-80"
            >
              {login.isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Verifying pass…
                </>
              ) : (
                <>
                  Login
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </>
              )}
            </motion.button>

            <p className="pt-1 text-center text-[12.5px] text-muted-foreground">
              New to Book_Ticket_App?{" "}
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
            initial={reduced ? false : { opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduced ? undefined : { opacity: 0, x: -12 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="space-y-3"
          >
            <InputField
              id={`${idPrefix}-signup-name`}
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

            <div className="grid gap-3 sm:grid-cols-2">
              <InputField
                id={`${idPrefix}-signup-email`}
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
                id={`${idPrefix}-signup-mobile`}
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
            </div>

            <div>
              <InputField
                id={`${idPrefix}-signup-password`}
                name="password"
                type={showSignupPwd ? "text" : "password"}
                autoComplete="new-password"
                label="Password"
                icon={Lock}
                placeholder="Min 8 chars (letters + numbers)"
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
              <AnimatePresence initial={false}>
                {signupPassword.length > 0 && (
                  <motion.div
                    initial={reduced ? false : { opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={reduced ? undefined : { opacity: 0, height: 0 }}
                    className="mt-2 space-y-1.5 overflow-hidden"
                  >
                    <div className="flex items-center gap-2">
                      <div className="grid flex-1 grid-cols-4 gap-1" aria-hidden="true">
                        {[1, 2, 3, 4].map((level) => (
                          <span
                            key={level}
                            className={cn(
                              "h-1.5 rounded-full transition-all duration-300",
                              strengthScore >= level
                                ? strengthScore <= 2
                                  ? "bg-warning"
                                  : "bg-success"
                                : "bg-muted"
                            )}
                          />
                        ))}
                      </div>
                      <span
                        className={cn(
                          "font-mono text-[10px] font-bold uppercase tracking-wider",
                          strengthScore <= 2 ? "text-warning" : "text-success"
                        )}
                      >
                        {strengthLabel}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                      {[
                        { ok: checks.length, label: "8+ chars" },
                        { ok: checks.letter, label: "1 letter" },
                        { ok: checks.number, label: "1 number" },
                        { ok: checks.special, label: "symbol" },
                      ].map((c) => (
                        <span
                          key={c.label}
                          className={cn(
                            "inline-flex items-center gap-1 transition-colors",
                            c.ok && "font-medium text-success"
                          )}
                        >
                          <Check className={cn("size-3", !c.ok && "opacity-30")} aria-hidden="true" />
                          {c.label}
                        </span>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <InputField
              id={`${idPrefix}-signup-confirm-password`}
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

            <motion.button
              type="submit"
              disabled={busy}
              whileTap={reduced || busy ? undefined : { scale: 0.985 }}
              className="cta-sheen mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-[14px] font-semibold text-primary-foreground shadow-[0_12px_28px_-10px_var(--primary)] transition-[filter,opacity] hover:brightness-110 disabled:cursor-progress disabled:opacity-80"
            >
              {signup.isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Creating pass…
                </>
              ) : (
                <>
                  Create account
                  <ArrowRight className="size-4" aria-hidden="true" />
                </>
              )}
            </motion.button>

            <p className="pt-0.5 text-center text-[12.5px] text-muted-foreground">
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
    </div>
  );
}
