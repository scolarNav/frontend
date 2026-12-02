import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/Providers";
import ConditionalShell from "@/components/ConditionalShell";
import CookieBanner from "@/components/CookieBanner";
import Analytics from "@/components/Analytics";
import { IS_PRODUCTION_SITE, SITE_URL, siteConfig } from "@/lib/site";

const display = Fraunces({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-display",
});

const body = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
});

// Hero text on public pages. Variable font: one file covers every weight and optical size.
const hero = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-hero",
  display: "swap",
});

const DEFAULT_TITLE = `${siteConfig.name} — ${siteConfig.tagline}`;

export const viewport: Viewport = {
  themeColor: "#3A0B3D",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: siteConfig.name,
  title: {
    default: DEFAULT_TITLE,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  // Pages set their own canonical via pageMetadata(); a root-level canonical would leak to every child.
  openGraph: {
    type: "website",
    siteName: siteConfig.name,
    locale: siteConfig.locale,
    title: DEFAULT_TITLE,
    description: siteConfig.description,
    url: SITE_URL,
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: siteConfig.description,
    ...(siteConfig.twitterHandle ? { site: siteConfig.twitterHandle } : {}),
  },
  verification: {
    google: siteConfig.verification.google,
    other: siteConfig.verification.bing ? { "msvalidate.01": siteConfig.verification.bing } : undefined,
  },
  // Staging/preview deployments must never be indexed; production is indexable by default.
  robots: IS_PRODUCTION_SITE
    ? { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } }
    : { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${display.variable} ${body.variable} ${hero.variable} font-body`}>
        <Providers>
          <ConditionalShell>{children}</ConditionalShell>
          <CookieBanner />
          <Analytics />
        </Providers>
      </body>
    </html>
  );
}
