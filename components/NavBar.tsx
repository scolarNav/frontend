"use client";

import { useEffect, useRef, useState } from "react";
import { hasAiAccess, planLabel } from "@/lib/plan";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, ChevronRight, LogOut, Menu, X } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { SHOW_GRANTS } from "@/lib/site";

const PUBLIC_LINKS = [
  ...(SHOW_GRANTS ? [{ href: "/grants", label: "Grants" }] : []),
  { href: "/countries", label: "Country guides" },
  { href: "/wins", label: "Wins" },
];

/** Top bar for public pages. Signed-in working screens use AppShell instead. */
export default function NavBar() {
  const { user, logout, loading } = useAuth();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const userRef = useRef<HTMLDivElement>(null);

  const isPro = hasAiAccess(user);

  useEffect(() => {
    setMobileOpen(false);
    setUserOpen(false);
  }, [pathname]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (userRef.current && !userRef.current.contains(e.target as Node)) setUserOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setUserOpen(false);
        setMobileOpen(false);
      }
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const isCurrent = (href: string) => (href === "/" ? pathname === "/" : pathname === href || !!pathname?.startsWith(`${href}/`));
  const desktopLink = (href: string) =>
    `relative inline-flex min-h-touch items-center px-3 text-sm transition-colors ${
      isCurrent(href)
        ? "font-semibold text-ink after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:bg-brand"
        : "text-ink-soft hover:text-ink"
    }`;
  const menuItem = "flex min-h-touch w-full items-center px-4 text-left text-sm text-ink-soft transition-colors hover:bg-surface hover:text-ink";
  const mobileLink = (href: string) =>
    `flex min-h-touch items-center justify-between gap-3 rounded-lg px-3 py-3 text-base font-semibold transition-colors ${
      isCurrent(href) ? "bg-lilac text-plum" : "text-ink hover:bg-surface-2 active:bg-surface-2"
    }`;

  // While the full-screen menu is open the page behind it must not scroll; close it if the screen widens to desktop.
  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const wide = window.matchMedia("(min-width: 1024px)");
    const onWide = () => wide.matches && setMobileOpen(false);
    wide.addEventListener("change", onWide);
    return () => {
      document.body.style.overflow = prev;
      wide.removeEventListener("change", onWide);
    };
  }, [mobileOpen]);

  return (
    <header className="sticky top-0 z-30 border-b border-rule bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-4 sm:px-6">
        <Link href="/" className="shrink-0" aria-label="ScolarNav home">
          <Image src="/logo/logo-primary.png" alt="" width={150} height={38} priority className="h-8 w-auto" />
        </Link>

        {/* Desktop navigation */}
        <nav aria-label="Main" className="hidden flex-1 items-center justify-center gap-4 lg:flex">
          {PUBLIC_LINKS.map(({ href, label }) => (
            <Link key={href} href={href} aria-current={isCurrent(href) ? "page" : undefined} className={desktopLink(href)}>
              {label}
            </Link>
          ))}
          {!loading && !user && (
            <Link href="/pricing" aria-current={isCurrent("/pricing") ? "page" : undefined} className={desktopLink("/pricing")}>
              Pricing
            </Link>
          )}
        </nav>

        {/* Desktop actions */}
        <div className="hidden items-center gap-2 lg:flex">
          {loading && <div aria-hidden="true" className="h-9 w-24 animate-soft-pulse rounded-md bg-surface-2" />}

          {!loading && !user && (
            <>
              <Link href="/login" className="inline-flex min-h-touch items-center px-3 text-sm text-ink-soft transition-colors hover:text-ink">
                Sign in
              </Link>
              <Link href="/register" className="btn-brand">
                Get started
              </Link>
            </>
          )}

          {!loading && user && (
            <>
              <Link href={user?.isCoach ? "/coaches/dashboard" : "/dashboard"} className="btn-brand">
                {user?.isCoach ? "Coach portal" : "Dashboard"}
              </Link>
              <div className="relative" ref={userRef}>
                <button
                  type="button"
                  onClick={() => setUserOpen((o) => !o)}
                  aria-expanded={userOpen}
                  aria-haspopup="menu"
                  aria-label="Account menu"
                  className="flex min-h-touch items-center gap-2 rounded-md px-2 text-ink transition-colors hover:bg-surface-2"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-plum text-sm font-semibold text-white">
                    {user.fullName.charAt(0).toUpperCase()}
                  </span>
                  <ChevronDown size={16} aria-hidden="true" className={`transition-transform duration-150 ${userOpen ? "rotate-180" : ""}`} />
                </button>
                {userOpen && (
                  <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-56 animate-fade-in rounded-xl bg-white py-1.5 shadow-raised">
                    <div className="mb-1 border-b border-rule px-4 py-2.5">
                      <p className="truncate text-sm font-semibold text-ink">{user.fullName}</p>
                      <p className="mt-0.5 text-xs text-slate">{planLabel(user)}</p>
                    </div>
                    <Link role="menuitem" href="/profile" className={menuItem}>Profile</Link>
                    <Link role="menuitem" href="/bookings" className={menuItem}>My sessions</Link>
                    {user.isCoach && <Link role="menuitem" href="/coaches/dashboard" className={menuItem}>Coach portal</Link>}
                    <Link role="menuitem" href="/billing" className={`${menuItem} ${isPro ? "" : "font-semibold !text-plum"}`}>
                      {isPro ? "Plan and billing" : "See plans"}
                    </Link>
                    {user.isAdmin && <Link role="menuitem" href="/admin" className={menuItem}>Admin</Link>}
                    <div className="mt-1 border-t border-rule pt-1">
                      <button type="button" role="menuitem" onClick={logout} className={`${menuItem} gap-2 !text-danger`}>
                        <LogOut size={16} aria-hidden="true" />
                        Sign out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Mobile actions */}
        <div className="flex items-center gap-2 lg:hidden">
          {/* The open menu has its own Get started button at the bottom. */}
          {!loading && !user && !mobileOpen && (
            <Link href="/register" className="btn-brand">
              Get started
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            aria-controls="mobile-menu"
            className="flex h-11 w-11 items-center justify-center rounded-md text-ink transition-colors hover:bg-surface-2"
          >
            {mobileOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Mobile menu: a full-screen panel under the bar. Links on top, the main action pinned to the bottom. */}
      {mobileOpen && (
        <div id="mobile-menu" className="fixed inset-x-0 bottom-0 top-16 z-30 flex animate-fade-in flex-col bg-white lg:hidden">
          <nav aria-label="Mobile" className="flex-1 overflow-y-auto px-4 pb-6 pt-4">
            {!loading && user && (
              <div className="flex items-center gap-3 rounded-xl bg-lilac p-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-plum text-base font-semibold text-white" aria-hidden="true">
                  {user.fullName.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold text-ink">{user.fullName}</p>
                  <p className="text-sm text-ink-soft">{planLabel(user)}</p>
                </div>
              </div>
            )}

            <p className={`eyebrow px-3 ${user ? "mt-6" : ""}`}>Explore</p>
            <ul className="mt-2 space-y-1">
              {[...PUBLIC_LINKS, ...(!loading && !user ? [{ href: "/pricing", label: "Pricing" }] : [])].map(({ href, label }) => (
                <li key={href}>
                  <Link href={href} aria-current={isCurrent(href) ? "page" : undefined} className={mobileLink(href)}>
                    {label}
                    <ChevronRight size={18} aria-hidden="true" className="text-slate" />
                  </Link>
                </li>
              ))}
            </ul>

            {!loading && user && (
              <>
                <p className="eyebrow mt-6 px-3">Your account</p>
                <ul className="mt-2 space-y-1">
                  {[
                    { href: "/profile", label: "Profile" },
                    { href: "/bookings", label: "My sessions" },
                    { href: "/billing", label: isPro ? "Plan and billing" : "See plans" },
                    ...(user.isAdmin ? [{ href: "/admin", label: "Admin" }] : []),
                  ].map(({ href, label }) => (
                    <li key={href}>
                      <Link href={href} aria-current={isCurrent(href) ? "page" : undefined} className={mobileLink(href)}>
                        {label}
                        <ChevronRight size={18} aria-hidden="true" className="text-slate" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </nav>

          <div className="border-t border-rule bg-white px-4 pb-6 pt-4">
            {loading && <div aria-hidden="true" className="h-11 w-full animate-soft-pulse rounded-md bg-surface-2" />}
            {!loading && !user && (
              <div className="grid gap-3">
                <Link href="/register" className="btn-brand w-full">Get started</Link>
                <Link href="/login" className="btn-secondary w-full">Sign in</Link>
              </div>
            )}
            {!loading && user && (
              <div className="grid gap-2">
                <Link href={user.isCoach ? "/coaches/dashboard" : "/dashboard"} className="btn-brand w-full">
                  {user.isCoach ? "Go to your coach portal" : "Go to your dashboard"}
                </Link>
                <button type="button" onClick={() => { setMobileOpen(false); logout(); }} className="btn-ghost w-full !text-danger hover:!bg-danger-soft">
                  <LogOut size={16} aria-hidden="true" />
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
