"use client";

import { useEffect, useState } from "react";
import { hasAiAccess, hasPlanTools, planLabel } from "@/lib/plan";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  Banknote,
  ChartLine,
  Compass,
  FileText,
  FingerprintPattern,
  FolderOpen,
  Globe,
  GraduationCap,
  House,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Map as MapIcon,
  Menu,
  Monitor,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  UserRound,
  Users,
  UserSearch,
  X,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";

interface NavItem {
  href: string;
  label: string;
  Icon: LucideIcon;
  /** Shows a "Plus" badge when the plan doesn't include it: "tools" = Plus/Max, "paid" = any paid plan. */
  pro?: "tools" | "paid";
}

/** Signed-in navigation, grouped by what the person is trying to do. Icons follow the Nov 2026 sidebar design. */
function buildNav(isCoach: boolean, isAdmin: boolean, coachApplicationPending = false): { title: string; items: NavItem[] }[] {
  return [
    {
      title: "Overview",
      items: isCoach
        ? [
            { href: "/coaches/dashboard", label: "Coach portal", Icon: GraduationCap },
            { href: "/dashboard?view=student", label: "Student dashboard", Icon: House },
          ]
        : [{ href: "/dashboard", label: "Dashboard", Icon: House }],
    },
    {
      title: "Find",
      items: [
        { href: "/discover", label: "Discover", Icon: Compass },
        { href: "/countries", label: "Country guides", Icon: Globe },
        { href: "/deadlines", label: "Deadlines", Icon: ChartLine },
      ],
    },
    {
      title: "Prepare",
      items: [
        { href: "/roadmap", label: "My roadmap", Icon: MapIcon, pro: "tools" },
        { href: "/interview", label: "Mock interview", Icon: Monitor, pro: "paid" },
        { href: "/mentor", label: "Mentor", Icon: FingerprintPattern },
        { href: "/cv", label: "My CV", Icon: FileText },
      ],
    },
    {
      title: "Support",
      items: [
        { href: "/coaches", label: "Find a coach", Icon: UserSearch },
        { href: "/bookings", label: "My sessions", Icon: FolderOpen },
        ...(!isCoach && coachApplicationPending ? [{ href: "/coaches/apply", label: "Coach application", Icon: GraduationCap }] : []),
      ],
    },
    {
      title: "Account",
      items: [
        { href: "/profile", label: "Profile", Icon: Users },
        { href: "/billing", label: "Plan and billing", Icon: Banknote },
        ...(isAdmin ? [{ href: "/admin", label: "Admin", Icon: UserRound }] : []),
      ],
    },
  ];
}

/** Coach portal navigation: only what a coach needs, plus a way back to the student side. */
function buildCoachNav(): { title: string; items: NavItem[] }[] {
  return [
    {
      title: "Coach portal",
      items: [
        { href: "/coaches/dashboard", label: "Overview", Icon: LayoutDashboard },
        { href: "/coaches/dashboard#bookings-heading", label: "Bookings", Icon: ListChecks },
        { href: "/coaches/dashboard#profile-heading", label: "Public profile", Icon: UserRound },
      ],
    },
    {
      title: "Account",
      items: [{ href: "/dashboard?view=student", label: "Switch to student view", Icon: ArrowLeftRight }],
    },
  ];
}

function isActive(pathname: string | null, href: string) {
  if (!pathname) return false;
  href = href.split(/[?#]/)[0];
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function usePlanAccess() {
  const { user } = useAuth();
  return { paid: hasAiAccess(user), tools: hasPlanTools(user), label: planLabel(user) };
}

function NavList({
  onNavigate,
  variant,
  collapsed = false,
}: {
  onNavigate?: () => void;
  variant: "student" | "coach";
  /** Icon-only rail: labels stay available to screen readers and as hover tooltips. */
  collapsed?: boolean;
}) {
  const { user } = useAuth();
  const pathname = usePathname();
  const access = usePlanAccess();
  const groups = variant === "coach" ? buildCoachNav() : buildNav(!!user?.isCoach, !!user?.isAdmin, user?.coachStatus === "pending");

  return (
    <nav aria-label="Main" className="space-y-4 lg:space-y-2">
      {groups.map((g, i) => (
        <div key={g.title}>
          {/* The group title fades out when collapsed (still read by screen readers); a divider fades in in its place. */}
          <div className="relative">
            <p className={`sidebar-fade whitespace-nowrap px-3 text-xs text-white/60 ${collapsed ? "opacity-0" : "opacity-100"}`}>
              {g.title}
            </p>
            {i > 0 && (
              <div
                aria-hidden="true"
                className={`sidebar-fade absolute inset-x-2 top-1/2 border-t border-white/10 ${collapsed ? "opacity-100" : "opacity-0"}`}
              />
            )}
          </div>
          <ul className="mt-1 space-y-0.5 lg:space-y-0">
            {g.items.map(({ href, label, Icon, pro }) => {
              const active = !href.includes("#") && isActive(pathname, href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    title={collapsed ? label : undefined}
                    className={`sidebar-link relative flex min-h-touch items-center gap-3 overflow-hidden rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-white ${
                      active ? "sidebar-active" : "text-white/90 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {/* The icon never moves: the same padding applies open or collapsed, so only the width changes. */}
                    <Icon size={18} aria-hidden="true" className="shrink-0" />
                    <span className={`sidebar-fade flex-1 whitespace-nowrap ${collapsed ? "opacity-0" : "opacity-100"}`}>{label}</span>
                    {pro && !access[pro] && (
                      <>
                        <span
                          className={`sidebar-fade rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-ink ${collapsed ? "opacity-0" : "opacity-100"}`}
                        >
                          Plus
                        </span>
                        <span
                          aria-hidden="true"
                          className={`sidebar-fade absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-brand ${collapsed ? "opacity-100" : "opacity-0"}`}
                        />
                      </>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

/** The profile photo uploaded on /profile; initials when there is none or it fails to load. */
function SidebarAvatar({ name, photoUrl, title }: { name: string; photoUrl?: string; title?: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [photoUrl]);
  const size = "h-11 w-11 shrink-0 rounded-full lg:h-9 lg:w-9";

  if (photoUrl && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={photoUrl}
        alt=""
        aria-hidden="true"
        title={title}
        width={44}
        height={44}
        onError={() => setFailed(true)}
        className={`${size} object-cover ring-2 ring-white/20`}
      />
    );
  }
  return (
    <span title={title} aria-hidden="true" className={`${size} flex items-center justify-center bg-ok text-sm font-bold text-white lg:text-xs`}>
      {initials(name)}
    </span>
  );
}

/** Bottom of the sidebar: who is signed in, a settings shortcut and sign out. */
function UserCard({
  onNavigate,
  variant,
  collapsed = false,
}: {
  onNavigate?: () => void;
  variant: "student" | "coach";
  collapsed?: boolean;
}) {
  const { user, loading, logout } = useAuth();
  const access = usePlanAccess();

  if (loading || !user) {
    if (collapsed) {
      return <div aria-hidden="true" className="mx-2 my-2 h-9 w-9 animate-soft-pulse rounded-full bg-white/15" />;
    }
    return (
      <div aria-hidden="true" className="flex items-center gap-3 px-3 py-3">
        <div className="h-11 w-11 animate-soft-pulse rounded-full bg-white/15" />
        <div className="flex-1 space-y-2">
          <div className="h-3 w-24 animate-soft-pulse rounded bg-white/15" />
          <div className="h-3 w-14 animate-soft-pulse rounded bg-white/15" />
        </div>
      </div>
    );
  }

  const iconBtn = "flex h-11 w-11 lg:h-9 lg:w-9 shrink-0 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-white";

  const plan = variant === "coach" ? "Coach" : access.label;

  return (
    <div
      key={collapsed ? "rail" : "full"}
      className={`animate-fade-in ${collapsed ? "flex flex-col items-start gap-1 px-2 py-1" : "flex items-center gap-2 px-2 py-2 lg:gap-1 lg:py-1"}`}
    >
      <SidebarAvatar name={user.fullName} photoUrl={user.photoUrl} title={collapsed ? `${user.fullName} · ${plan}` : undefined} />
      <span className={collapsed ? "sr-only" : "min-w-0 flex-1"}>
        <span className="block truncate text-sm font-semibold text-white">{user.fullName}</span>
        <span className="block text-xs text-white/70">{plan}</span>
      </span>
      <Link href="/profile" onClick={onNavigate} aria-label="Profile and settings" title="Profile and settings" className={iconBtn}>
        <Settings size={18} aria-hidden="true" />
      </Link>
      <button
        type="button"
        onClick={() => {
          onNavigate?.();
          logout();
        }}
        aria-label="Sign out"
        title="Sign out"
        className={iconBtn}
      >
        <LogOut size={18} aria-hidden="true" />
      </button>
    </div>
  );
}

function Logo() {
  return <Image src="/logo/logo-white.png" alt="" width={205} height={54} priority className="h-10 w-auto" />;
}

const SIDEBAR_BG = "bg-plum bg-gradient-to-b from-plum to-[#231924]";
const COLLAPSE_KEY = "ScolarNav_sidebar_collapsed";

/** Layout for signed-in screens: a fixed sidebar on large screens, a top bar with a drawer on small ones. */
export default function AppShell({ children, variant = "student" }: { children: React.ReactNode; variant?: "student" | "coach" }) {
  const home = variant === "coach" ? "/coaches/dashboard" : "/dashboard";
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // Desktop only: icon-only sidebar. Remembered on this device.
  const [collapsed, setCollapsed] = useState(false);
  // Off until the saved state has been applied, so opening a page never plays the collapse animation.
  const [animate, setAnimate] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
    } catch {
      /* storage blocked: keep it expanded */
    }
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setAnimate(true)));
    return () => cancelAnimationFrame(frame);
  }, []);

  function toggleCollapsed() {
    setCollapsed((c) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1");
      } catch {
        /* storage blocked: the choice lasts for this visit only */
      }
      return !c;
    });
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className={`min-h-screen ${collapsed ? "lg:pl-16" : "lg:pl-64"} ${animate ? "shell-motion" : ""}`}>
      {/* Desktop sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden flex-col overflow-hidden lg:flex ${collapsed ? "w-16" : "w-64"} ${
          animate ? "sidebar-motion" : ""
        } ${SIDEBAR_BG}`}
      >
        {/* The toggle is pinned to the sidebar's right edge, so it travels with the edge and ends up centred on the rail. */}
        <div className="relative flex items-center border-b border-white/10 py-3 pl-6 pr-14">
          <Link
            href={home}
            aria-label="ScolarNav dashboard"
            aria-hidden={collapsed || undefined}
            tabIndex={collapsed ? -1 : undefined}
            className={`sidebar-fade inline-block shrink-0 focus-visible:outline-white ${collapsed ? "pointer-events-none opacity-0" : "opacity-100"}`}
          >
            <Logo />
          </Link>
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="absolute right-2.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/10 hover:text-white active:bg-white/15 focus-visible:outline-white"
          >
            {collapsed ? <PanelLeftOpen size={20} aria-hidden="true" /> : <PanelLeftClose size={20} aria-hidden="true" />}
          </button>
        </div>
        <div className="sidebar-scroll flex-1 overflow-y-auto overflow-x-hidden px-3 py-3">
          <NavList variant={variant} collapsed={collapsed} />
        </div>
        <div className="border-t border-white/10 p-2">
          <UserCard variant={variant} collapsed={collapsed} />
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className={`sticky top-0 z-30 flex h-16 items-center justify-between px-4 lg:hidden ${SIDEBAR_BG}`}>
        <Link href={home} aria-label="ScolarNav dashboard" className="focus-visible:outline-white">
          <Logo />
        </Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
          className="flex h-11 w-11 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/10 focus-visible:outline-white"
        >
          <Menu size={22} aria-hidden="true" />
        </button>
      </header>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
            className="absolute inset-0 animate-fade-in bg-ink/50"
          />
          <div className={`absolute inset-y-0 left-0 flex w-72 max-w-full animate-fade-in flex-col shadow-overlay ${SIDEBAR_BG}`}>
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <Logo />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="flex h-11 w-11 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/10 focus-visible:outline-white"
              >
                <X size={22} aria-hidden="true" />
              </button>
            </div>
            <div className="sidebar-scroll flex-1 overflow-y-auto px-4 py-5">
              <NavList variant={variant} onNavigate={() => setOpen(false)} />
            </div>
            <div className="border-t border-white/10 p-3">
              <UserCard variant={variant} onNavigate={() => setOpen(false)} />
            </div>
          </div>
        </div>
      )}

      <main id="main" className="page-enter min-w-0">
        {children}
      </main>
    </div>
  );
}
