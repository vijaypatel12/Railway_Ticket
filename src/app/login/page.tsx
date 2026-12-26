import type { Metadata } from "next";
import { AuthScreen } from "@/features/auth/auth-screen";

export const metadata: Metadata = {
  title: "Login — Book_Ticket_App",
  description: "Log in or create your Book_Ticket_App account.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const sp = await searchParams;
  const initialTab = sp.tab === "signup" ? "signup" : "login";
  return <AuthScreen initialTab={initialTab} />;
}
