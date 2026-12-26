import { z } from "zod";

/* ---- Normalizers --------------------------------------------------------- */

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function normalizeMobile(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits;
}

/* ---- Schemas ------------------------------------------------------------- */

export const MobileSchema = z
  .string()
  .transform(normalizeMobile)
  .refine((v) => /^[6-9]\d{9}$/.test(v), {
    error: "Enter a valid 10-digit Indian mobile number.",
  });

export const SignupSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, { error: "Name must be at least 2 characters." })
      .max(80, { error: "Name is too long." }),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.email({ error: "Enter a valid email address (e.g. name@gmail.com)." })),
    mobile: MobileSchema,
    password: z
      .string()
      .min(8, { error: "Password must be at least 8 characters." })
      .max(128, { error: "Password is too long." })
      .regex(/[a-zA-Z]/, { error: "Include at least one letter." })
      .regex(/[0-9]/, { error: "Include at least one number." }),
    confirmPassword: z.string().optional(),
  })
  .refine((d) => d.confirmPassword === undefined || d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    error: "Passwords do not match.",
  });

export const LoginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, { error: "Enter your email address or mobile number." }),
  password: z
    .string()
    .min(1, { error: "Enter your password." }),
});

export type SignupInput = z.input<typeof SignupSchema>;
export type LoginInput = z.input<typeof LoginSchema>;

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  mobile: string;
  createdAt: string;
}

export interface AuthErrorResponse {
  error: string;
  fieldErrors?: Record<string, string[] | undefined>;
}

export function firstFieldError(
  fieldErrors: Record<string, string[] | undefined> | undefined,
  fallback: string
): string {
  if (!fieldErrors) return fallback;
  return Object.values(fieldErrors).flat().find(Boolean) ?? fallback;
}
