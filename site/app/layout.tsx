import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Inter, Libre_Baskerville, Source_Serif_4 } from "next/font/google";
import "./globals.css";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import Analytics from "@/components/Analytics";
import Offline from "@/components/Offline";
import AppTabs from "@/components/AppTabs";
import Toast from "@/components/Toast";
import { themeScript } from "@/lib/theme";
import { og } from "@/lib/og";

const display = Libre_Baskerville({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-libre" });
const serif = Source_Serif_4({ subsets: ["latin"], variable: "--font-source" });
const sans = Inter({ subsets: ["latin"], variable: "--font-inter" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-ibm-mono" });

const blurb = "Tech internships and new grad roles in Europe, with the hiring process at each company.";

export const metadata: Metadata = {
  metadataBase: new URL("https://internradar.eu"),
  title: {
    default: "internradar",
    template: "%s - internradar",
  },
  description: blurb,
  ...og("internradar", blurb, "home", "/"),
  // only the feed: each page has its own address, and the error page has none
  alternates: { types: { "application/rss+xml": "/feed.xml" } },
  icons: {
    icon: [{ url: "/icons/icon-32.png", sizes: "32x32", type: "image/png" }, { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: { title: "internradar", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4efe6" },
    { media: "(prefers-color-scheme: dark)", color: "#121513" },
  ],
  colorScheme: "light dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // the theme script sets data-theme on <html> before React runs, hence suppressHydrationWarning
    <html lang="en" className={`${display.variable} ${serif.variable} ${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen flex flex-col max-md:pb-[calc(3.25rem+env(safe-area-inset-bottom))]">
        <a
          href="#main"
          className="sr-only bg-ink px-4 py-2.5 text-sm font-semibold text-bg focus:not-sr-only focus:fixed focus:top-3 focus:left-4 focus:z-50"
        >
          Skip to content
        </a>
        <Nav />
        <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
          {children}
        </main>
        <Footer />
        <Analytics />
        <Offline />
        <AppTabs />
        <Toast />
      </body>
    </html>
  );
}
