"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AuthErrorResponse, SafeUser } from "@/lib/auth-schemas";

export const AUTH_QUERY_KEY = ["auth", "me"] as const;

async function fetchMe(): Promise<SafeUser | null> {
  const res = await fetch("/api/auth/me", { cache: "no-store" });
  if (!res.ok) return null;
  const data = (await res.json()) as { user?: SafeUser | null };
  return data.user ?? null;
}

export class AuthRequestError extends Error {
  fieldErrors?: Record<string, string[] | undefined>;
  status: number;
  constructor(message: string, status: number, fieldErrors?: Record<string, string[] | undefined>) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

async function postAuth<T extends object>(url: string, payload: T): Promise<SafeUser> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as { user?: SafeUser } & Partial<AuthErrorResponse>;
  if (!res.ok || !data.user) {
    throw new AuthRequestError(
      data.error ?? "Something went wrong. Please try again.",
      res.status,
      data.fieldErrors
    );
  }
  return data.user;
}

export function useAuth() {
  const queryClient = useQueryClient();

  const meQuery = useQuery({
    queryKey: AUTH_QUERY_KEY,
    queryFn: fetchMe,
    staleTime: 60_000,
    retry: false,
  });

  const loginMutation = useMutation({
    mutationFn: (payload: { identifier: string; password: string }) =>
      postAuth("/api/auth/login", payload),
    onSuccess: (user) => {
      queryClient.setQueryData(AUTH_QUERY_KEY, user);
    },
  });

  const signupMutation = useMutation({
    mutationFn: (payload: {
      name: string;
      email: string;
      mobile: string;
      password: string;
      confirmPassword: string;
    }) => postAuth("/api/auth/signup", payload),
    onSuccess: (user) => {
      queryClient.setQueryData(AUTH_QUERY_KEY, user);
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      await fetch("/api/auth/logout", { method: "POST" });
    },
    onSuccess: () => {
      queryClient.setQueryData(AUTH_QUERY_KEY, null);
    },
  });

  return {
    user: meQuery.data ?? null,
    loading: meQuery.isLoading,
    login: loginMutation,
    signup: signupMutation,
    logout: logoutMutation,
  };
}
