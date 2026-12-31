"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthModal } from "./auth-modal-provider";
import type { AuthTab } from "./auth-form";

/**
 * Legacy wrapper kept so any direct import renders the structured popup
 * modal over the homepage instead of an open full-page login display.
 */
export function AuthScreen({ initialTab = "login" }: { initialTab?: AuthTab }) {
  const router = useRouter();
  const { openAuthModal } = useAuthModal();

  useEffect(() => {
    router.replace(`/?auth=${initialTab}`);
    openAuthModal(initialTab);
  }, [initialTab, openAuthModal, router]);

  return null;
}
