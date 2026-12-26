import type { Metadata } from "next";
import { AuthScreen } from "@/features/auth/auth-screen";

export const metadata: Metadata = {
  title: "Create Account — Book_Ticket_App",
  description: "Sign up for Book_Ticket_App with your name, email, mobile number, and password.",
};

export default function SignupPage() {
  return <AuthScreen initialTab="signup" />;
}
