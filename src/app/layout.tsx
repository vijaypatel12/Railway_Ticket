import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: "Book_Ticket_App — One journey. Two legs. Zero waitlist.",
  description:
    "When the direct Indian Railways ticket is waitlisted, our AI agent checks every smaller segment of the same train and finds where seats are actually free. Stay on the train, switch berths at a junction, arrive confirmed.",
  keywords: ["Indian Railways", "waitlist", "split ticket", "railway availability", "AI agent", "IRCTC"],
  icons: { icon: "/logo.svg" },
  openGraph: {
    title: "Book_Ticket_App",
    description: "One journey. Two legs. Zero waitlist.",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F4F2EC" },
    { media: "(prefers-color-scheme: dark)", color: "#061221" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body className="font-sans antialiased">
        {/* React 19 hoists these to <head>; fonts load with display=swap */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font -- App Router root layout; loads site-wide */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Space+Grotesk:wght@400;500;600;700&display=swap"
        />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
