"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { BadgeCheck, Search, SearchX, Users } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { HumanCoach } from "@/lib/types";
import { CoachCard } from "@/components/CoachBits";
import { Skeleton } from "@/components/ui/Skeleton";

type Sort = "recommended" | "rating" | "fee" | "sessions";
type Credential = "all" | "winner" | "panel";

const SORTS: { value: Sort; label: string }[] = [
  { value: "recommended", label: "Recommended" },
  { value: "rating", label: "Highest rated" },
  { value: "fee", label: "Lowest fee" },
  { value: "sessions", label: "Most sessions" },
];

const OUTLINE_BTN =
  "inline-flex min-h-touch items-center justify-center rounded-xl bg-white/50 px-5 font-button text-sm text-ink ring-1 ring-inset ring-ink transition-colors hover:bg-white";

function CoachDirectory() {
  const router = useRouter();
  const { user } = useAuth();
  // The coaching invitation is for winners: students who marked a scholarship as won, or who already applied to
  // coach. Everyone else sees only the directory.
  const isWinner =
    !!user && !user.isCoach && (user.savedOpportunities?.some((s) => s.status === "awarded") || !!user.coachStatus);
  const params = useSearchParams();

  const [coaches, setCoaches] = useState<HumanCoach[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const [q, setQ] = useState(params.get("q") ?? "");
  const [scholarship, setScholarship] = useState(params.get("scholarship") ?? "");
  const [country, setCountry] = useState(params.get("country") ?? "");
  const [credential, setCredential] = useState<Credential>((params.get("type") as Credential) || "all");
  const [sort, setSort] = useState<Sort>((params.get("sort") as Sort) || "recommended");

  const load = useCallback(() => {
    setLoading(true);
    setFailed(false);
    api
      .get<{ coaches: HumanCoach[] }>("/coaches", { auth: false })
      .then((d) => setCoaches(d.coaches ?? []))
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  // Keep the filters in the address so a filtered list can be shared or bookmarked.
  useEffect(() => {
    const next = new URLSearchParams();
    if (q.trim()) next.set("q", q.trim());
    if (scholarship) next.set("scholarship", scholarship);
    if (country) next.set("country", country);
    if (credential !== "all") next.set("type", credential);
    if (sort !== "recommended") next.set("sort", sort);
    const qs = next.toString();
    router.replace(qs ? `/coaches?${qs}` : "/coaches", { scroll: false });
  }, [q, scholarship, country, credential, sort, router]);

  const { scholarshipOptions, countryOptions } = useMemo(() => {
    const s = new Map<string, string>();
    const c = new Set<string>();
    for (const coach of coaches) {
      for (const sch of coach.scholarships) {
        s.set(sch.opportunityId, sch.opportunityTitle);
        if (sch.country) c.add(sch.country);
      }
    }
    return {
      scholarshipOptions: [...s.entries()].sort((a, b) => a[1].localeCompare(b[1])),
      countryOptions: [...c].sort((a, b) => a.localeCompare(b)),
    };
  }, [coaches]);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = coaches.filter((c) => {
      if (scholarship && !c.scholarships.some((s) => s.opportunityId === scholarship)) return false;
      if (country && !c.scholarships.some((s) => s.country === country)) return false;
      if (credential === "winner" && !(c.verifiedAwards?.length)) return false;
      if (credential === "panel" && c.credential !== "panel_member") return false;
      if (term) {
        const hay = `${c.name} ${c.bio} ${c.scholarships.map((s) => s.opportunityTitle).join(" ")}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
    // "recommended" keeps the server's order: rating weighted by how many reviews back it.
    if (sort === "rating") list.sort((a, b) => (b.averageRating ?? 0) - (a.averageRating ?? 0) || (b.ratingCount ?? 0) - (a.ratingCount ?? 0));
    if (sort === "fee") list.sort((a, b) => a.sessionFeeUSD - b.sessionFeeUSD);
    if (sort === "sessions") list.sort((a, b) => b.totalSessions - a.totalSessions);
    return list;
  }, [coaches, q, scholarship, country, credential, sort]);

  const filtered = !!(q.trim() || scholarship || country || credential !== "all");
  const clear = () => {
    setQ("");
    setScholarship("");
    setCountry("");
    setCredential("all");
  };
  const verifiedCount = coaches.filter((c) => c.verifiedAwards?.length).length;

  return (
    <div className="light-fields min-h-screen bg-lilac px-4 py-10 sm:px-8 sm:py-16">
      <div className="mx-auto max-w-6xl">
        <header className="font-hero">
          <p className="text-base text-ink-soft">Human coaching</p>
          <h1 className="mt-1 text-4xl font-bold leading-none tracking-tight text-ink sm:text-6xl">Find a coach</h1>
          <p className="mt-4 max-w-2xl font-sans text-base leading-relaxed text-ink-soft">
            Book a session with someone who won the scholarship you want, or sat on its selection panel. We check every
            winner&apos;s award before their profile goes live.
          </p>
        </header>

        {/* Filters */}
        <section aria-label="Filter coaches" className="mt-8 rounded-3xl bg-white p-4 sm:p-6">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="md:col-span-2 lg:col-span-4">
              <label htmlFor="cd-q" className="label">Search</label>
              <div className="relative">
                <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate" aria-hidden="true" />
                <input
                  id="cd-q"
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  className="input pl-10"
                  placeholder="Coach name, scholarship or topic"
                />
              </div>
            </div>
            <div className="min-w-0">
              <label htmlFor="cd-sch" className="label">Scholarship</label>
              <select id="cd-sch" value={scholarship} onChange={(e) => setScholarship(e.target.value)} className="input w-full">
                <option value="">All scholarships</option>
                {scholarshipOptions.map(([id, title]) => (
                  <option key={id} value={id}>{title}</option>
                ))}
              </select>
            </div>
            <div className="min-w-0">
              <label htmlFor="cd-country" className="label">Study country</label>
              <select id="cd-country" value={country} onChange={(e) => setCountry(e.target.value)} className="input w-full">
                <option value="">All countries</option>
                {countryOptions.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="min-w-0">
              <label htmlFor="cd-type" className="label">Coach type</label>
              <select id="cd-type" value={credential} onChange={(e) => setCredential(e.target.value as Credential)} className="input w-full">
                <option value="all">All coaches</option>
                <option value="winner">Verified winners</option>
                <option value="panel">Selection panel members</option>
              </select>
            </div>
            <div className="min-w-0">
              <label htmlFor="cd-sort" className="label">Sort by</label>
              <select id="cd-sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="input w-full">
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Results */}
        <section aria-labelledby="results-heading" className="mt-8">
          <h2 id="results-heading" className="sr-only">Coaches</h2>
          {loading ? (
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Loading coaches">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <li key={i} className="rounded-3xl bg-white p-6">
                  <div className="flex gap-4">
                    <Skeleton className="h-12 w-12 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-5 w-2/3" />
                      <Skeleton className="h-4 w-1/2" />
                    </div>
                  </div>
                  <Skeleton className="mt-5 h-16 w-full" />
                  <Skeleton className="mt-5 h-10 w-1/2" />
                </li>
              ))}
            </ul>
          ) : failed ? (
            <div role="alert" className="flex flex-col items-center rounded-3xl bg-white px-6 py-14 text-center">
              <h3 className="font-hero text-2xl font-bold text-ink">We couldn&apos;t load the coaches</h3>
              <p className="mt-2 max-w-md text-sm text-ink-soft">Check your connection and try again.</p>
              <button type="button" onClick={load} className="btn-brand mt-6 rounded-xl px-6">Try again</button>
            </div>
          ) : coaches.length === 0 ? (
            <div className="flex flex-col items-center rounded-3xl bg-white px-6 py-14 text-center">
              <span aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-2xl bg-lilac text-plum">
                <Users size={26} />
              </span>
              <h3 className="mt-5 font-hero text-2xl font-bold text-ink">Coaches are on their way</h3>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
                We are checking the first winners&apos; awards now. In the meantime, your AI coaching covers every scholarship in the catalogue.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link href="/discover" className="btn-brand rounded-xl px-6">Browse scholarships</Link>
                {isWinner && <Link href="/coaches/become" className={OUTLINE_BTN}>Become a coach</Link>}
              </div>
            </div>
          ) : (
            <>
              <p className="mb-4 text-sm text-ink-soft" aria-live="polite">
                {shown.length === coaches.length
                  ? `${coaches.length} coach${coaches.length === 1 ? "" : "es"}${verifiedCount ? `, ${verifiedCount} verified winner${verifiedCount === 1 ? "" : "s"}` : ""}`
                  : `${shown.length} of ${coaches.length} coaches match`}
              </p>
              {shown.length === 0 ? (
                <div className="flex flex-col items-center rounded-3xl bg-white px-6 py-14 text-center">
                  <span aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-2xl bg-lilac text-plum">
                    <SearchX size={26} />
                  </span>
                  <h3 className="mt-5 font-hero text-2xl font-bold text-ink">No coaches match these filters</h3>
                  <p className="mt-2 max-w-md text-sm text-ink-soft">Try another scholarship or country, or clear the filters to see everyone.</p>
                  {filtered && (
                    <button type="button" onClick={clear} className="btn-brand mt-6 rounded-xl px-6">Clear filters</button>
                  )}
                </div>
              ) : (
                <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {shown.map((c) => (
                    <CoachCard key={c._id} coach={c} highlightOpportunityId={scholarship || undefined} />
                  ))}
                </ul>
              )}
            </>
          )}
        </section>

        {/* How we check coaches, and the way in for winners: shown only to students who have won a scholarship */}
        {isWinner && (
        <section className="mt-12 grid gap-4 lg:grid-cols-2" aria-label="About our coaches">
          <div className="rounded-3xl bg-white p-6 sm:p-8">
            <h2 className="flex items-center gap-2 font-hero text-xl font-bold text-ink">
              <BadgeCheck size={22} className="text-ok" aria-hidden="true" />
              How we check coaches
            </h2>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-ink-soft">
              <li>Winners send us the award email or letter they received. We check who sent it and that it hasn&apos;t been changed.</li>
              <li>Selection panel members join only by our invitation.</li>
              <li>Ratings come only from students who completed a paid session. We show an average once a coach has 3 reviews.</li>
            </ul>
          </div>
          <div className="flex flex-col rounded-3xl bg-plum p-6 text-white sm:p-8">
            <h2 className="font-hero text-xl font-bold">Won a scholarship?</h2>
            <p className="mt-2 text-sm leading-relaxed text-white/85">
              Verify your award and coach the next applicants. You set your own fee.
            </p>
            <Link href="/coaches/become" className="btn-outline-light mt-6 self-start focus-visible:outline-white">
              Become a coach
            </Link>
          </div>
        </section>
        )}
      </div>
    </div>
  );
}

export default function CoachesPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-lilac" />}>
      <CoachDirectory />
    </Suspense>
  );
}
