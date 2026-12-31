"use client";

import { ThemeProvider } from "next-themes";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { Toaster } from "sonner";
import { AuthModalProvider } from "@/features/auth/auth-modal-provider";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 30_000 },
          mutations: { retry: 0 },
        },
      })
  );

  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
      <QueryClientProvider client={queryClient}>
        <AuthModalProvider>
          {children}
          <Toaster
          position="bottom-center"
          toastOptions={{
            style: {
              background: "var(--card)",
              color: "var(--card-foreground)",
              border: "1px solid var(--border)",
              borderRadius: "14px",
              fontSize: "13.5px",
              boxShadow: "0 12px 34px -16px rgba(10, 26, 42, 0.28)",
            },
          }}
        />
        </AuthModalProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
