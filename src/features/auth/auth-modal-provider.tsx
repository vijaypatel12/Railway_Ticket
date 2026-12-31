"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { SafeUser } from "@/lib/auth-schemas";
import { AuthModal } from "./auth-modal";
import type { AuthTab } from "./auth-form";

interface OpenOptions {
  onSuccess?: (user: SafeUser) => void;
}

interface AuthModalContextValue {
  isOpen: boolean;
  tab: AuthTab;
  openAuthModal: (tab?: AuthTab, options?: OpenOptions) => void;
  closeAuthModal: () => void;
  setTab: (tab: AuthTab) => void;
}

const AuthModalContext = createContext<AuthModalContextValue | null>(null);

export function AuthModalProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [tab, setTab] = useState<AuthTab>("login");
  const successCbRef = useRef<((user: SafeUser) => void) | undefined>(undefined);

  const openAuthModal = useCallback((nextTab: AuthTab = "login", options?: OpenOptions) => {
    successCbRef.current = options?.onSuccess;
    setTab(nextTab);
    setIsOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsOpen(false);
  }, []);

  // Automatically open popup when redirected from /login -> /?auth=login or /signup -> /?auth=signup
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const authParam = params.get("auth");
    if (authParam === "login" || authParam === "signup") {
      // Schedule cleanly outside synchronous effect body
      const id = window.requestAnimationFrame(() => {
        setTab(authParam);
        setIsOpen(true);
      });
      params.delete("auth");
      const nextQuery = params.toString();
      const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}${window.location.hash}`;
      window.history.replaceState({}, "", nextUrl);
      return () => window.cancelAnimationFrame(id);
    }
  }, []);

  const value = useMemo<AuthModalContextValue>(
    () => ({ isOpen, tab, openAuthModal, closeAuthModal, setTab }),
    [isOpen, tab, openAuthModal, closeAuthModal]
  );

  return (
    <AuthModalContext.Provider value={value}>
      {children}
      <AuthModal
        open={isOpen}
        tab={tab}
        onOpenChange={setIsOpen}
        onTabChange={setTab}
        onSuccess={(user) => {
          const cb = successCbRef.current;
          successCbRef.current = undefined;
          cb?.(user);
        }}
      />
    </AuthModalContext.Provider>
  );
}

export function useAuthModal() {
  const ctx = useContext(AuthModalContext);
  if (!ctx) {
    throw new Error("useAuthModal must be used inside <AuthModalProvider>.");
  }
  return ctx;
}
