"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import AppShell from "./AppShell";
import NavBar from "./NavBar";
import SiteFooter from "./SiteFooter";

// Short, focused flows with no site navigation.
const FOCUS_ROUTES = ["/login", "/register", "/forgot-password", "/reset-password", "/verify-email", "/unsubscribe", "/onboarding"];

// Signed-in working screens: sidebar layout.
const APP_ROUTES = [
  "/dashboard",
  "/profile",
  "/cv",
  "/roadmap",
  "/mentor",
  "/interview",
  "/deadlines",
  "/bookings",
  "/applications",
  "/wins/share",
  "/verify-award",
  "/billing",
];

// Public pages that signed-in students see inside their portal (sidebar layout) instead of the site header.
const PORTAL_PUBLIC_ROUTES = ["/discover", "/countries", "/opportunities", "/pricing"];

// The coach directory (exactly /coaches) also opens inside the portal; coach profiles, booking and the coach
// recruitment pages keep their own full-width layouts.
const PORTAL_PUBLIC_EXACT = ["/coaches"];

const matches = (pathname: string | null, routes: string[]) =>
  !!pathname && routes.some((r) => pathname === r || pathname.startsWith(`${r}/`));

function SkipLink() {
  return (
    <a
      href="#main"
      className="sr-only rounded-md bg-white px-4 py-2 text-sm font-semibold text-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50"
    >
      Skip to content
    </a>
  );
}

export default function ConditionalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, loading } = useAuth();

  // Signed-in students browse /discover and the country guides inside their portal (sidebar layout); visitors and search engines get
  // the public page. A stored token counts while the account loads, so returning students do not see the
  // public layout flash first.
  const [hasToken, setHasToken] = useState(false);
  useEffect(() => {
    try { setHasToken(!!localStorage.getItem("ScolarNav_token")); } catch { /* storage blocked */ }
  }, []);
  const portalPublic =
    (matches(pathname, PORTAL_PUBLIC_ROUTES) || PORTAL_PUBLIC_EXACT.includes(pathname ?? "")) && (!!user || (loading && hasToken));

  // The admin area owns its own layout.
  if (pathname?.startsWith("/admin")) return <>{children}</>;

  if (matches(pathname, FOCUS_ROUTES)) {
    return (
      <div className="flex min-h-screen flex-col">
        <SkipLink />
        <header className="border-b border-rule bg-white">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
            <Link href="/" aria-label="ScolarNav home" className="shrink-0">
              <Image src="/logo/logo-primary.png" alt="" width={150} height={38} priority className="h-8 w-auto" />
            </Link>
            <Link href="/" className="inline-flex min-h-touch items-center text-sm text-ink-soft transition-colors hover:text-ink">
              Back to site
            </Link>
          </div>
        </header>
        {/* A flex column so a page's own background (the auth gradient) can fill the screen below the header. */}
        <main id="main" className="page-enter flex flex-1 flex-col">
          {children}
        </main>
      </div>
    );
  }

  if (matches(pathname, ["/coaches/dashboard"])) {
    return (
      <>
        <SkipLink />
        <AppShell variant="coach">{children}</AppShell>
      </>
    );
  }

  if (matches(pathname, APP_ROUTES) || portalPublic) {
    return (
      <>
        <SkipLink />
        <AppShell>{children}</AppShell>
      </>
    );
  }

  return (
    <>
      <SkipLink />
      <NavBar />
      <main id="main" className="page-enter min-h-screen">
        {children}
      </main>
      {/* Flush footer where the page ends on its own full-bleed band: the home graduates image, the plum coach
          forms, and the lilac opportunity detail and legal pages. */}
      <SiteFooter
        flush={
          pathname === "/" ||
          pathname === "/terms" ||
          pathname === "/privacy" ||
          pathname === "/coaches/apply" ||
          /^\/coaches\/[^/]+\/book$/.test(pathname ?? "") ||
          /^\/opportunities\/[^/]+$/.test(pathname ?? "")
        }
      />
    </>
  );
}
