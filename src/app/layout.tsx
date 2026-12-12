import type { Metadata } from "next";
import {
  Plus_Jakarta_Sans,
  JetBrains_Mono,
  Instrument_Serif,
} from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { AuthModal } from "@/components/AuthModal";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  variable: "--font-instrument",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://stagepass.app"),
  title: {
    default: "StagePass — Discover & Book Live Events",
    template: "%s · StagePass",
  },
  description:
    "Discover concerts, conferences, theatre and sport. Reserve seats in seconds with live availability, locked pricing and free cancellation before showtime.",
  keywords: [
    "event tickets",
    "concert booking",
    "theatre tickets",
    "conference passes",
    "live events",
  ],
  openGraph: {
    title: "StagePass — Discover & Book Live Events",
    description:
      "Curated live experiences with live availability, locked pricing and instant cancellation.",
    type: "website",
    images: ["/images/hero-concert.jpg"],
  },
};

const preloadTheme = `(function(){var t='light';try{if(localStorage.getItem('stagepass-theme')==='dark')t='dark';}catch(e){}document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t;var m=document.querySelector('meta[name="color-scheme"]');if(m)m.setAttribute('content',t);})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${plusJakartaSans.variable} ${jetbrainsMono.variable} ${instrumentSerif.variable}`}
    >
      <head>
        <meta name="color-scheme" content="light" />
        <script dangerouslySetInnerHTML={{ __html: preloadTheme }} />
      </head>
      <body className="min-h-screen flex flex-col bg-canvas text-ink font-sans antialiased selection:bg-accent/20 selection:text-ink">
        <ThemeProvider>
          <AuthProvider>
            <Navbar />
            <main className="flex-1 w-full">{children}</main>
            <Footer />
            <AuthModal />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
