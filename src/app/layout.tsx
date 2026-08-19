import type { Metadata } from "next";
import { Inter, Source_Serif_4 } from "next/font/google";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const sourceSerif = Source_Serif_4({
  variable: "--font-source-serif",
  subsets: ["latin"],
});

/**
 * Shared description, drawn from the About page's own wording rather than written
 * fresh, so search results and link previews say what AIBT says about itself.
 *
 * Kept near 155 characters: Google truncates beyond roughly that, and the previous
 * description was long enough to be cut mid-sentence.
 */
const DESCRIPTION =
  "AIBT delivers certificate courses, executive education and public-sector training for professionals, institutions and emerging leaders across Nigeria and Africa.";

const SITE_NAME = "AIBT — Athena Institute of Business & Technology";

/**
 * Canonical origin, read from SITE_URL so it is not hardcoded.
 *
 * It must match the host that actually serves the site: aibt.ng currently
 * 308-redirects to www.aibt.ng, so declaring the apex would point canonical links
 * and social images at a redirect. Set SITE_URL in Vercel to whichever host you
 * settle on and this follows it — no code change, and one place to change it if the
 * redirect is ever reversed.
 */
const SITE_ORIGIN = (process.env.SITE_URL ?? "https://www.aibt.ng").replace(/\/+$/, "");

export const metadata: Metadata = {
  /**
   * Required for link previews. Without it, Next cannot turn the icon and social
   * image filenames into the absolute URLs that WhatsApp, LinkedIn and X demand —
   * they ignore relative paths, which is why the site currently previews bare.
   */
  metadataBase: new URL(SITE_ORIGIN),

  // No title template here on purpose: each page already sets its own full title
  // ending in "— AIBT", and a template would double the suffix.
  title: SITE_NAME,
  description: DESCRIPTION,

  applicationName: "AIBT",
  alternates: { canonical: "/" },

  openGraph: {
    type: "website",
    siteName: "AIBT",
    title: SITE_NAME,
    description: DESCRIPTION,
    url: SITE_ORIGIN,
    locale: "en_NG",
    // The image is picked up automatically from src/app/opengraph-image.png by
    // filename convention, so it is not listed here.
  },

  twitter: {
    card: "summary_large_image",
    title: SITE_NAME,
    description: DESCRIPTION,
  },

  robots: {
    index: true,
    follow: true,
    // Admin pages set their own noindex; this is the default for public pages.
    googleBot: { index: true, follow: true },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${sourceSerif.variable}`}>
      <body className="flex min-h-screen flex-col bg-white font-sans text-charcoal antialiased">
        <Nav />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
