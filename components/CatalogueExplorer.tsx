"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { hasPlanTools } from "@/lib/plan";
import { api } from "@/lib/api";
import { Opportunity, RecommendationMatch } from "@/lib/types";
import OpportunityCard from "@/components/OpportunityCard";
import { useAuth } from "@/lib/auth-context";
import Link from "next/link";
import { PAGE_SIZE, type Pagination } from "@/lib/opportunities";
import PagerLink from "@/components/PagerLink";
import { ChevronDown, RefreshCw, Search, SearchX, SlidersHorizontal, UserRound } from "lucide-react";
import { SHOW_GRANTS } from "@/lib/site";
import { opportunityPath } from "@/lib/paths";
import { knownProvider } from "@/lib/opportunities";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/Skeleton";
import { ProgressBar } from "@/components/ui/Spinner";

const TYPES = [
  { value: "", label: "All types" },
  { value: "scholarship", label: "Scholarships" },
  { value: "fellowship", label: "Fellowships" },
  { value: "study_program", label: "Study programs" },
  { value: "immigration_pathway", label: "Immigration pathways" },
];

const DEGREE_LEVELS = [
  { value: "", label: "Any level" },
  { value: "undergraduate", label: "Undergraduate" },
  { value: "masters", label: "Master's" },
  { value: "phd", label: "PhD" },
  { value: "postdoc", label: "Postdoc" },
  { value: "professional", label: "Professional" },
  { value: "none", label: "No degree required" },
];

// Countries as stored by the scraper: these are the values that appear in the DB
const SCHOLARSHIP_COUNTRIES = [
  { value: "United Kingdom", label: "United Kingdom" },
  { value: "United States", label: "United States" },
  { value: "Germany", label: "Germany" },
  { value: "Canada", label: "Canada" },
  { value: "Australia", label: "Australia" },
  { value: "Netherlands", label: "Netherlands" },
  { value: "Sweden", label: "Sweden" },
  { value: "France", label: "France" },
  { value: "Japan", label: "Japan" },
  { value: "South Korea", label: "South Korea" },
  { value: "Norway", label: "Norway" },
  { value: "Denmark", label: "Denmark" },
  { value: "Switzerland", label: "Switzerland" },
  { value: "Belgium", label: "Belgium" },
  { value: "Ireland", label: "Ireland" },
  { value: "New Zealand", label: "New Zealand" },
  { value: "Finland", label: "Finland" },
  { value: "Austria", label: "Austria" },
  { value: "Italy", label: "Italy" },
  { value: "China", label: "China" },
  { value: "South Africa", label: "South Africa" },
  { value: "Nigeria", label: "Nigeria" },
  { value: "Kenya", label: "Kenya" },
  { value: "Ghana", label: "Ghana" },
  { value: "Egypt", label: "Egypt" },
  { value: "Rwanda", label: "Rwanda" },
  { value: "Morocco", label: "Morocco" },
  { value: "Ethiopia", label: "Ethiopia" },
  { value: "Multiple", label: "Multiple / International" },
];

const STUDY_FIELDS = [
  "Computer Science",
  "Engineering",
  "Business",
  "Economics",
  "Medicine",
  "Public Health",
  "Law",
  "Agriculture",
  "Education",
  "Social Sciences",
  "Environmental Science",
  "Architecture",
  "Arts",
  "Humanities",
  "International Relations",
  "Finance",
  "Development Studies",
  "Journalism",
  "Mathematics",
  "Public Policy",
];

const TIER_CONFIG = {
  strong: { label: "Strong fit", badge: "badge-ok" },
  good: { label: "Good fit", badge: "badge-info" },
  moderate: { label: "Moderate fit", badge: "" },
  weak: { label: "Weak fit", badge: "badge-danger" },
};

function ForYouPanel() {
  const { user } = useAuth();
  const [matches, setMatches] = useState<RecommendationMatch[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fetched, setFetched] = useState(false);
  const [dismissing, setDismissing] = useState<string | null>(null);
  const [dismissedCount, setDismissedCount] = useState(0);
  const [isLimited, setIsLimited] = useState(false);

  const isPro = hasPlanTools(user);

  const fetchRecommendations = useCallback(async (force = false) => {
    setLoading(true);
    setError(null);
    try {
      const url = force ? "/opportunities/recommended?force=true" : "/opportunities/recommended";
      const data = await api.get<{ recommendations: RecommendationMatch[]; limited?: boolean }>(url);
      setMatches(data.recommendations);
      setIsLimited(data.limited ?? false);
      if (force) setDismissedCount(0);
    } catch (err: any) {
      // If the server returns UPGRADE_REQUIRED for a free user, show the upgrade
      // teaser instead of a raw error. This can happen while the server restarts.
      if (err.message?.includes("UPGRADE_REQUIRED") && !isPro) {
        setMatches([]);
        setIsLimited(true);
      } else {
        setError(err.message || "Couldn't load recommendations.");
      }
    } finally {
      setLoading(false);
      setFetched(true);
    }
  }, [isPro]);

  const handleDismiss = useCallback(async (opportunityId: string) => {
    setDismissing(opportunityId);
    try {
      await api.post(`/opportunities/${opportunityId}/dismiss`);
      setMatches((prev) => prev.filter((m) => m.opportunityId !== opportunityId));
      setDismissedCount((n) => n + 1);
    } catch {
      // dismiss failed silently, so the user is not disrupted
    } finally {
      setDismissing(null);
    }
  }, []);

  useEffect(() => {
    if (!user || !user.cvData) return;
    fetchRecommendations();
  }, [user, fetchRecommendations]);

  if (!user) {
    return (
      <div className="mt-8 max-w-xl">
        <EmptyState
          className="bg-white ring-1 ring-rule"
          icon={UserRound}
          title="Sign in to see your matches"
          description="Create an account, upload your CV, and we will rank every opportunity by how well it fits your actual background."
          action={
            <div className="flex gap-3">
              <Link href="/login" className="btn-secondary">Sign in</Link>
              <Link href="/register" className="btn-brand">Create account</Link>
            </div>
          }
        />
      </div>
    );
  }

  if (!user.cvData) {
    return (
      <div className="mt-8 max-w-xl">
        <EmptyState
          className="bg-white ring-1 ring-rule"
          title="Upload your CV to unlock matches"
          description="We read your actual education, experience and skills, then rank every opportunity against it. No generic suggestions."
          action={<Link href="/cv" className="btn-brand">Upload CV</Link>}
        />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mt-8" role="status" aria-label="Scoring opportunities against your CV">
        <ProgressBar label="Scoring opportunities against your CV" />
        <p className="mb-6 mt-2 text-sm text-slate">Scoring opportunities against your CV</p>
        <div className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} aria-hidden="true" className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-rule">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/3" />
              <Skeleton className="h-3 w-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mt-8 max-w-xl">
        <ErrorState className="bg-white ring-1 ring-rule" title="Could not load your matches" message={error} onRetry={() => fetchRecommendations()} />
      </div>
    );
  }

  if (fetched && matches.length === 0) {
    return (
      <div className="mt-8 max-w-xl">
        <EmptyState className="bg-white ring-1 ring-rule"
          title="No strong matches yet"
          description={
            dismissedCount > 0
              ? `You dismissed ${dismissedCount} suggestion${dismissedCount !== 1 ? "s" : ""}. Refresh to see new ones, or add target countries and a degree level to your profile for better results.`
              : "We did not find opportunities that clearly match your profile. Adding target countries and a degree level is the fastest way to improve results."
          }
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" onClick={() => fetchRecommendations(true)} className="btn-brand">Refresh</button>
              <Link href="/profile" className="btn-secondary">Update profile</Link>
            </div>
          }
        />
      </div>
    );
  }

  const hasEligibilityGap = (standoutFactor: string | null) =>
    !!standoutFactor && standoutFactor.toLowerCase().startsWith("none");

  return (
    <div className="mt-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate">
          {matches.length} opportunit{matches.length !== 1 ? "ies" : "y"} ranked by profile fit
          {dismissedCount > 0 && <span> · {dismissedCount} dismissed</span>}
        </p>
        <button type="button" onClick={() => fetchRecommendations(true)} disabled={loading} className="btn-secondary btn-sm">
          <RefreshCw size={14} aria-hidden="true" />
          Refresh results
        </button>
      </div>

      <ul className="space-y-3">
        {matches.map((match) => {
          const tier = TIER_CONFIG[match.fitTier] ?? TIER_CONFIG.moderate;
          const opp = match.opportunity;
          if (!opp) return null;
          const isDismissing = dismissing === match.opportunityId;
          const gapOnly = hasEligibilityGap(match.standoutFactor || "");

          return (
            <li key={match.opportunityId} className="rounded-2xl bg-white p-5 ring-1 ring-rule-strong">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <Link href={opportunityPath(opp)} className="group block min-w-0 flex-1">
                  <span className={`badge mb-2 ${tier.badge}`}>
                    {tier.label}
                    {match.fitScore != null ? ` · ${match.fitScore}/100` : ""}
                  </span>
                  <span className="block break-words font-hero text-lg font-semibold leading-snug text-ink transition-colors group-hover:text-plum">
                    {opp.title}
                  </span>
                  <span className="mt-0.5 block text-sm text-slate">{[knownProvider(opp.provider), opp.country].filter(Boolean).join(" · ")}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => handleDismiss(match.opportunityId)}
                  disabled={isDismissing}
                  aria-busy={isDismissing}
                  className="btn-ghost btn-sm shrink-0"
                >
                  {isDismissing ? "Removing" : "Not for me"}
                </button>
              </div>

              {match.urgency && <p className="mt-2 text-sm font-semibold text-warn">{match.urgency}</p>}

              <p className="mt-3 text-sm leading-relaxed text-ink-soft">{match.reasoning}</p>

              {match.standoutFactor && (
                <p className="mt-2 text-sm text-slate">
                  <span className={`font-semibold ${gapOnly ? "text-danger" : "text-ink"}`}>{gapOnly ? "Gap: " : "Edge: "}</span>
                  {match.standoutFactor}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      {isLimited && (
        <div className="mt-6 rounded-2xl bg-lilac p-5">
          <p className="font-display text-lg text-ink">Showing 3 heuristic matches</p>
          <p className="mt-1 text-sm leading-relaxed text-ink-soft">
            Plus and Max use your full CV to score every opportunity from 0 to 100, rank them by fit, and explain exactly why each one matches, or does not.
          </p>
          <Link href="/billing" className="btn-brand mt-4">Unlock full matching</Link>
        </div>
      )}

      {!isLimited && (
        <p className="mt-8 text-sm leading-relaxed text-slate">
          Scores are based on your CV{user.cvData?.parsedAt ? ` (uploaded ${new Date(user.cvData.parsedAt).toLocaleDateString()})` : ""}
          {user.profile?.targetCountries?.length ? ` and target countries (${user.profile.targetCountries.slice(0, 2).join(", ")})` : ""}. Committees make the final call.{" "}
          <Link href="/cv" className="font-semibold text-plum underline underline-offset-2">Update CV</Link>
          {" or "}
          <Link href="/profile" className="font-semibold text-plum underline underline-offset-2">update profile</Link> to sharpen results.
        </p>
      )}
    </div>
  );
}

export interface CatalogueInitialData {
  opportunities: Opportunity[];
  pagination: Pagination;
}

export type CatalogueView = "catalogue" | "for-you";

/**
 * The full catalogue at /discover: search, filters, pagination and the For you tab (CV-ranked matches).
 * `initialQuery` and `initialLevel` come from the home page's search box (?q=, ?level=), and
 * `initialView` from ?view=for-you, so other pages can link straight to a student's matches.
 */
export default function CatalogueExplorer({
  initial,
  initialView = "catalogue",
  initialQuery = "",
  initialLevel = "",
}: {
  initial: CatalogueInitialData | null;
  initialView?: CatalogueView;
  initialQuery?: string;
  initialLevel?: string;
}) {
  const { user, loading: authLoading } = useAuth();
  // The server renders page 1 unfiltered; a search carried over from the home page needs one client fetch.
  const carriedFilters = !!(initialQuery || initialLevel);

  const [opportunities, setOpportunities] = useState<Opportunity[]>(initial?.opportunities ?? []);
  const [pagination, setPagination] = useState<Pagination | null>(initial?.pagination ?? null);
  const [loading, setLoading] = useState(!initial || carriedFilters);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState(initialQuery);
  const [type, setType] = useState("");
  const [degreeLevel, setDegreeLevel] = useState(initialLevel);
  const [country, setCountry] = useState("");
  const [field, setField] = useState("");
  const [openOnly, setOpenOnly] = useState(false);
  const [page, setPage] = useState(initial?.pagination.page ?? 1);
  // The server already rendered the initial view; skip the first client fetch when nothing has changed.
  const skipInitialFetch = useRef(!!initial && !carriedFilters);
  const [activeTab, setActiveTab] = useState<CatalogueView>(initialView);
  // Portal layout only: the type/level/field/country filters sit behind the sliders button.
  const [showFilters, setShowFilters] = useState(false);

  // Keep ?view= in the address bar so the For you tab can be bookmarked and shared, without a navigation.
  function selectTab(view: CatalogueView) {
    setActiveTab(view);
    try {
      const url = new URL(window.location.href);
      if (view === "for-you") url.searchParams.set("view", "for-you");
      else url.searchParams.delete("view");
      window.history.replaceState(null, "", url.toString());
    } catch { /* history unavailable */ }
  }

  const resetPage = useCallback(() => setPage(1), []);

  const fetchOpportunities = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (type) params.set("type", type);
      // incubators/accelerators live on /grants: exclude when no specific type is selected
      else params.set("excludeType", "incubator");
      if (degreeLevel) params.set("degreeLevel", degreeLevel);
      if (country) params.set("country", country);
      if (field) params.set("field", field);
      if (openOnly) params.set("openOnly", "true");
      params.set("page", String(page));
      params.set("limit", String(PAGE_SIZE));

      const data = await api.get<{ opportunities: Opportunity[]; pagination: Pagination }>(
        `/opportunities?${params.toString()}`,
        { auth: false }
      );
      setOpportunities(data.opportunities);
      setPagination(data.pagination);
    } catch (err: any) {
      setError(err.message || "Couldn't load opportunities right now.");
    } finally {
      setLoading(false);
    }
  }, [q, type, degreeLevel, country, field, openOnly, page]);

  useEffect(() => {
    if (skipInitialFetch.current) {
      skipInitialFetch.current = false;
      return;
    }
    const timeout = setTimeout(fetchOpportunities, 300);
    return () => clearTimeout(timeout);
  }, [fetchOpportunities]);

  function handleFilterChange(setter: (v: string) => void) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      setter(e.target.value);
      resetPage();
    };
  }

  const hasFilters = !!(q || type || degreeLevel || country || field || openOnly);
  function clearFilters() {
    setQ(""); setType(""); setDegreeLevel(""); setCountry(""); setField(""); setOpenOnly(false); setPage(1);
  }

  const firstName = user?.fullName?.split(" ")[0] ?? "there";
  const select =
    "block w-full min-h-touch appearance-none rounded-lg border border-control bg-white px-4 pr-10 text-sm text-ink focus:border-plum focus:outline-none focus:ring-2 focus:ring-plum/30";
  const pageBtn = (active: boolean) =>
    `inline-flex h-11 w-11 items-center justify-center rounded-lg text-sm font-semibold transition-colors ${
      active ? "bg-plum text-white" : "bg-white text-ink-soft ring-1 ring-inset ring-rule-strong hover:bg-lilac hover:text-plum"
    }`;

  // Signed-in students see Discover inside their portal (see ConditionalShell): lilac page, big title,
  // search with a filters toggle, two-column cards. Visitors keep the public plum hero below.
  const portal = !authLoading && !!user;
  const advancedActive = !!(type || degreeLevel || country || field || openOnly);
  const filtersOpen = showFilters || advancedActive;

  const tabs = (onDark: boolean) => (
    <div role="tablist" aria-label="Catalogue view" className={`inline-flex gap-1 rounded-full p-1 ${onDark ? "bg-plum-soft" : "bg-white shadow-raised"}`}>
      {([
        { key: "catalogue", label: "Catalogue" },
        { key: "for-you", label: "For you" },
      ] as const).map((t) => {
        const selected = activeTab === t.key;
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => selectTab(t.key)}
            className={`min-h-touch rounded-full px-6 font-hero text-sm font-semibold transition-colors ${
              onDark
                ? `focus-visible:outline-white ${selected ? "bg-white text-ink" : "text-white/85 hover:text-white"}`
                : selected ? "bg-plum text-white" : "text-ink-soft hover:text-ink"
            }`}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className={portal ? "light-fields min-h-screen bg-lilac pb-8" : undefined}>
      {portal && user && (
        <header className="mx-auto w-full max-w-5xl px-4 pt-10 sm:px-8 sm:pt-16">
          <h1 className="font-hero text-4xl font-bold leading-tight tracking-tight text-ink sm:text-6xl lg:text-7xl">Find your next opportunity</h1>
          {!user.cvData && (
            <p className="mt-4 text-sm text-ink-soft sm:text-base">
              <Link href="/cv" className="font-semibold text-plum underline underline-offset-2">Upload your CV</Link> to unlock personalised matching and coaching.
            </p>
          )}
          <div className="mt-8">{tabs(false)}</div>
        </header>
      )}

      {!portal && (
      <section className="bg-plum text-white">
        <div className="mx-auto w-full max-w-6xl px-4 pb-24 pt-12 sm:px-6 sm:pb-28 sm:pt-16">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl font-hero">
              {!authLoading && user ? (
                <>
                  <h1 className="text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl">
                    {user.cvData ? "Find your next" : `Welcome, ${firstName}.`}
                    {user.cvData && <><br /><span className="text-brand">opportunity.</span></>}
                  </h1>
                  {!user.cvData && (
                    <p className="mt-4 text-base text-white/85 sm:text-lg">
                      <Link href="/cv" className="font-semibold text-white underline underline-offset-2 focus-visible:outline-white">Upload your CV</Link> to unlock personalised matching and coaching.
                    </p>
                  )}
                </>
              ) : (
                <>
                  <h1 className="text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl">
                    Discover <span className="text-brand">opportunities.</span>
                  </h1>
                  <p className="mt-4 text-base text-white/85 sm:text-lg">
                    Search every scholarship, fellowship, study program and immigration pathway, or switch to For you for matches ranked against your CV.
                  </p>
                </>
              )}
            </div>
            {!authLoading && user && (
              <Link href="/dashboard" className="btn-outline-light focus-visible:outline-white">My dashboard</Link>
            )}
          </div>

          <div className="mt-8">{tabs(true)}</div>
        </div>
      </section>
      )}

      <div className={portal ? "mx-auto w-full max-w-5xl px-4 sm:px-8" : "mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6"}>
        {activeTab === "for-you" ? (
          <div className={portal ? "mt-8 rounded-2xl bg-white p-6 shadow-raised sm:p-8" : "relative z-10 -mt-12 rounded-2xl bg-white p-6 shadow-raised ring-1 ring-rule sm:p-8"}>
            <ForYouPanel />
          </div>
        ) : (
          <>
            {/* Filters, overlapping the hero */}
            <form role="search" onSubmit={(e) => e.preventDefault()} className={portal ? "mt-6 space-y-3" : "relative z-10 -mt-12 space-y-4 rounded-2xl bg-white p-5 shadow-raised ring-1 ring-rule sm:p-6"}>
              {portal ? (
                <div className="flex items-center gap-2 rounded-2xl bg-white py-1.5 pl-5 pr-2 shadow-raised ring-1 ring-rule focus-within:ring-2 focus-within:ring-plum">
                  <Search size={22} className="shrink-0 text-slate" aria-hidden="true" />
                  <label htmlFor="f-q" className="sr-only">Search by title, provider or keyword</label>
                  <input
                    id="f-q"
                    type="search"
                    value={q}
                    onChange={handleFilterChange(setQ)}
                    placeholder="Search..."
                    className="min-h-touch min-w-0 flex-1 bg-transparent py-3 text-base text-ink outline-none placeholder:text-slate sm:text-lg"
                  />
                  <button
                    type="button"
                    onClick={() => setShowFilters((v) => !v)}
                    aria-expanded={filtersOpen}
                    aria-controls="discover-filters"
                    aria-label={filtersOpen ? "Hide filters" : "Show filters"}
                    title="Filters"
                    className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-ink-soft transition-colors hover:bg-lilac hover:text-plum"
                  >
                    <SlidersHorizontal size={22} aria-hidden="true" />
                    {advancedActive && <span aria-hidden="true" className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-brand" />}
                  </button>
                </div>
              ) : (
              <div className="relative">
                <label htmlFor="f-q" className="sr-only">Search by title, provider or keyword</label>
                <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate" aria-hidden="true" />
                <input
                  id="f-q"
                  type="search"
                  value={q}
                  onChange={handleFilterChange(setQ)}
                  placeholder="Search by title, provider or keyword"
                  className="block w-full min-h-touch rounded-lg border border-control bg-white py-3 pl-11 pr-4 text-base text-ink placeholder:text-slate focus:border-plum focus:outline-none focus:ring-2 focus:ring-plum/30"
                />
              </div>
              )}

              {(!portal || filtersOpen) && (
              <div id="discover-filters" className={portal ? "space-y-4 rounded-2xl bg-white p-5 shadow-raised ring-1 ring-rule" : "space-y-4"}>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { id: "f-type", label: "Type", value: type, set: setType, options: TYPES },
                  { id: "f-level", label: "Degree level", value: degreeLevel, set: setDegreeLevel, options: DEGREE_LEVELS },
                  { id: "f-field", label: "Field of study", value: field, set: setField, options: [{ value: "", label: "All fields" }, ...STUDY_FIELDS.map((f) => ({ value: f, label: f }))] },
                  { id: "f-country", label: "Country", value: country, set: setCountry, options: [{ value: "", label: "All countries" }, ...SCHOLARSHIP_COUNTRIES] },
                ].map((f) => (
                  <div key={f.id} className="relative">
                    <label htmlFor={f.id} className="sr-only">{f.label}</label>
                    <select id={f.id} value={f.value} onChange={handleFilterChange(f.set)} className={select}>
                      {f.options.map((o) => <option key={o.value || "all"} value={o.value}>{o.label}</option>)}
                    </select>
                    <ChevronDown size={16} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate" aria-hidden="true" />
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex min-h-touch cursor-pointer items-center gap-3 text-sm text-ink-soft">
                  <input
                    type="checkbox"
                    checked={openOnly}
                    onChange={() => { setOpenOnly((v) => !v); setPage(1); }}
                    className="h-5 w-5 accent-plum"
                  />
                  Open for applications only
                </label>
                {hasFilters && (
                  <button type="button" onClick={clearFilters} className="min-h-touch rounded-lg px-4 text-sm font-semibold text-plum transition-colors hover:bg-lilac">
                    Clear filters
                  </button>
                )}
              </div>
              </div>
              )}
            </form>

            {SHOW_GRANTS && (
              <p className="mt-5 text-sm text-slate">
                Looking for startup grants?{" "}
                <Link href="/grants" className="font-semibold text-plum underline underline-offset-2">Browse the grants catalogue</Link>
              </p>
            )}

            <div className="mt-8 flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm text-slate" aria-live="polite">
                {pagination && !loading && !error && (
                  <>
                    {pagination.total.toLocaleString("en-GB")} result{pagination.total !== 1 ? "s" : ""}
                    {pagination.pages > 1 && ` · page ${pagination.page} of ${pagination.pages}`}
                  </>
                )}
                {loading && "Loading results"}
              </p>
              {!openOnly && (
                <p className="text-xs text-slate">
                  &ldquo;Dates to be announced&rdquo; programmes repeat every year; their next dates are not published yet.
                </p>
              )}
            </div>

            <div className="mt-5">
              {loading && (
                <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
                  {Array.from({ length: 6 }, (_, i) => (
                    <li key={i} className="space-y-4 rounded-2xl bg-white p-5 ring-1 ring-rule">
                      <Skeleton className="h-5 w-32" />
                      <Skeleton className="h-5 w-4/5" />
                      <Skeleton className="h-4 w-1/2" />
                    </li>
                  ))}
                </ul>
              )}

              {error && !loading && <ErrorState className="bg-white ring-1 ring-rule" title="Could not load opportunities" message={error} onRetry={fetchOpportunities} />}

              {!loading && !error && opportunities.length === 0 && (
                <div className="flex flex-col items-start gap-4 rounded-2xl bg-white p-8 ring-1 ring-rule sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <SearchX size={22} className="mt-0.5 shrink-0 text-slate" aria-hidden="true" />
                    <div>
                      <p className="font-hero text-lg font-semibold text-ink">No opportunities match those filters.</p>
                      <p className="mt-1 text-sm text-ink-soft">Try widening your search or removing a filter.</p>
                    </div>
                  </div>
                  {hasFilters && <button type="button" onClick={clearFilters} className="btn-brand shrink-0">Clear filters</button>}
                </div>
              )}

              {!loading && !error && opportunities.length > 0 && (
                <ul className={portal ? "grid gap-6 md:grid-cols-2 md:gap-8" : "grid gap-5 sm:grid-cols-2 lg:grid-cols-3"}>
                  {opportunities.map((o) => (
                    <li key={o._id}><OpportunityCard opportunity={o} variant={portal ? "portal" : undefined} /></li>
                  ))}
                </ul>
              )}

              {pagination && pagination.pages > 1 && !loading && (
                <nav aria-label="Pagination" className="mt-10 flex flex-wrap items-center justify-center gap-2">
                  <PagerLink basePath="/opportunities" firstHref="/discover" target={page - 1} current={page} disabled={page === 1 || loading} onGo={setPage} className="btn-secondary btn-sm" rel="prev">
                    Previous
                  </PagerLink>

                  {Array.from({ length: pagination.pages }, (_, i) => i + 1)
                    .filter((p) => p === 1 || p === pagination.pages || Math.abs(p - page) <= 2)
                    .reduce<(number | "…")[]>((acc, p, idx, arr) => {
                      if (idx > 0 && p - (arr[idx - 1] as number) > 1) acc.push("…");
                      acc.push(p);
                      return acc;
                    }, [])
                    .map((p, i) =>
                      p === "…" ? (
                        <span key={`ellipsis-${i}`} className="px-1 text-sm text-slate" aria-hidden="true">…</span>
                      ) : (
                        <PagerLink
                          key={p}
                          basePath="/opportunities"
                          firstHref="/discover"
                          target={p as number}
                          current={page}
                          disabled={loading}
                          onGo={setPage}
                          label={`Page ${p}`}
                          className={pageBtn(page === p)}
                        >
                          {p}
                        </PagerLink>
                      )
                    )}

                  <PagerLink basePath="/opportunities" firstHref="/discover" target={page + 1} current={page} disabled={page === pagination.pages || loading} onGo={setPage} className="btn-secondary btn-sm" rel="next">
                    Next
                  </PagerLink>
                </nav>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
