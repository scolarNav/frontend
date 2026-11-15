"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { Celebration } from "@/lib/types";
import { ErrorState } from "@/components/ui/States";
import { SkeletonGrid } from "@/components/ui/Skeleton";

const AWARD_LABELS: Record<string, string> = {
  scholarship: "Scholarship",
  study_program: "Study programme",
  fellowship: "Fellowship",
  incubator: "Incubator",
  immigration_pathway: "Visa or pathway",
};

/** Filters on the wall. "By country" keeps every win but groups them under country headings. */
const FILTERS = [
  { key: "all", label: "All" },
  { key: "scholarships", label: "Scholarships", types: ["scholarship", "fellowship"] },
  { key: "admissions", label: "Admissions", types: ["study_program"] },
  { key: "visas", label: "Visas", types: ["immigration_pathway"] },
  { key: "country", label: "By country" },
] as const;
type FilterKey = (typeof FILTERS)[number]["key"];

const chip = (active: boolean) =>
  `inline-flex min-h-touch items-center rounded-full px-5 text-sm transition-colors ${
    active ? "bg-plum font-semibold text-white" : "text-ink-soft ring-1 ring-inset ring-control hover:bg-lilac hover:text-plum"
  }`;

export default function WinsWall({ initial }: { initial: Celebration[] | null }) {
  const { user } = useAuth();
  const [celebrations, setCelebrations] = useState<Celebration[]>(initial ?? []);
  const [loading, setLoading] = useState(!initial);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterKey>("all");

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const { celebrations: data } = await api.get<{ celebrations: Celebration[] }>("/celebrations", { auth: false });
      setCelebrations(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't load the wins wall.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // The server already rendered the wall; only fetch client-side if that failed.
    if (initial) return;
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial]);

  const shareHref = user ? "/wins/share" : "/register";
  const active = FILTERS.find((f) => f.key === filter)!;
  const types: readonly string[] | null = "types" in active ? active.types : null;
  const shown = types ? celebrations.filter((c) => types.includes(c.awardType)) : celebrations;
  const featured = filter === "all" ? shown.filter((c) => c.isFeatured) : [];
  const regular = filter === "all" ? shown.filter((c) => !c.isFeatured) : shown;

  // Grouped view: countries alphabetically, wins without a country last.
  const byCountry = Object.entries(
    shown.reduce<Record<string, Celebration[]>>((acc, c) => {
      const key = c.country || "Other";
      (acc[key] ??= []).push(c);
      return acc;
    }, {})
  ).sort(([a], [b]) => (a === "Other" ? 1 : b === "Other" ? -1 : a.localeCompare(b)));

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-plum text-white">
        <div className="relative mx-auto grid w-full max-w-6xl items-center gap-12 px-4 pb-24 pt-14 sm:px-6 sm:pb-28 sm:pt-20 lg:grid-cols-2">
          <div className="font-hero">
            <h1 className="text-5xl font-bold leading-none tracking-tight text-white sm:text-6xl lg:text-7xl">
              Students who
              <br />
              <span className="text-brand">made it.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-white/85 sm:text-xl">
              Real people, real wins. Each of them prepared for this, and now they are in.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              {!user && <Link href="/register" className="btn-brand focus-visible:outline-white">Join ScolarNav</Link>}
              <Link href={shareHref} className={`${user ? "btn-brand" : "btn-outline-light"} focus-visible:outline-white`}>
                Share your win
              </Link>
            </div>
          </div>

          <HeroArt />
        </div>
      </section>

      {/* Filters, overlapping the hero */}
      <div className="relative z-10 mx-auto -mt-8 w-full max-w-6xl px-4 sm:px-6">
        <div role="group" aria-label="Filter wins" className="flex flex-wrap items-center gap-2 rounded-2xl bg-white px-4 py-3 shadow-raised ring-1 ring-rule sm:gap-3 sm:px-5">
          {FILTERS.map((f) => (
            <button key={f.key} type="button" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)} className={chip(filter === f.key)}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mx-auto w-full max-w-6xl px-4 pb-8 pt-12 sm:px-6 sm:pt-16">
        <p className="sr-only" aria-live="polite">{loading ? "" : `${shown.length} wins shown`}</p>

        {loading && <SkeletonGrid count={6} />}
        {error && !loading && <ErrorState title="Could not load the wins wall" message={error} onRetry={load} />}

        {!loading && !error && celebrations.length === 0 && (
          <WallEmpty
            title="The wall is waiting for its first name."
            body="Every win you share becomes proof for the next student that this path is real."
            action={<Link href={shareHref} className="btn-brand">Share your story</Link>}
          />
        )}

        {!loading && !error && celebrations.length > 0 && shown.length === 0 && (
          <WallEmpty
            title={`No ${active.label.toLowerCase()} wins shared yet.`}
            body="Wins of every kind appear on the full wall."
            action={<button type="button" onClick={() => setFilter("all")} className="btn-brand">Show all wins</button>}
          />
        )}

        {!loading && !error && shown.length > 0 && filter === "country" && (
          <div className="space-y-14">
            {byCountry.map(([country, wins]) => (
              <section key={country} aria-labelledby={`country-${country}`}>
                <h2 id={`country-${country}`} className="font-hero text-2xl font-bold text-ink sm:text-3xl">
                  {country} <span className="text-base font-normal text-slate">({wins.length})</span>
                </h2>
                <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {wins.map((c) => <CelebrationCard key={c._id} c={c} />)}
                </div>
              </section>
            ))}
          </div>
        )}

        {!loading && !error && shown.length > 0 && filter !== "country" && (
          <>
            {featured.length > 0 && (
              <section className="mb-14" aria-labelledby="featured-heading">
                <h2 id="featured-heading" className="font-hero text-2xl font-bold text-ink sm:text-3xl">Featured</h2>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  {featured.map((c) => <CelebrationCard key={c._id} c={c} featured />)}
                </div>
              </section>
            )}
            {regular.length > 0 && (
              <section aria-labelledby="all-heading">
                {featured.length > 0 && <h2 id="all-heading" className="font-hero text-2xl font-bold text-ink sm:text-3xl">All wins</h2>}
                <div className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-3 ${featured.length > 0 ? "mt-5" : ""}`}>
                  {regular.map((c) => <CelebrationCard key={c._id} c={c} />)}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** Placeholder win card on brand rings: the shape a student's own story will take on the wall. */
function HeroArt() {
  return (
    <div aria-hidden="true" className="relative hidden h-96 lg:block">
      <svg viewBox="0 0 400 400" className="absolute -right-24 -top-24 w-full text-brand opacity-40" fill="none" stroke="currentColor" strokeWidth="1">
        <circle cx="250" cy="200" r="190" />
        <circle cx="270" cy="180" r="140" />
        <circle cx="290" cy="160" r="90" />
      </svg>

      <div className="absolute left-8 top-16 w-80 -rotate-6 rounded-2xl bg-white p-6 text-ink shadow-overlay">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-2 font-hero text-sm font-bold text-ink-soft">YN</span>
          <div className="text-xs leading-snug text-ink-soft">
            <p>Your name here</p>
            <p>Your country, your level</p>
          </div>
        </div>
        <p className="mt-5 font-hero text-lg font-bold leading-snug text-ink">Your scholarship,<br />in your words.</p>
        <div className="mt-4 space-y-2">
          <div className="h-2 w-11/12 rounded-full bg-surface-2" />
          <div className="h-2 w-2/3 rounded-full bg-surface-2" />
        </div>
      </div>

      <p className="absolute right-4 top-48 rotate-2 rounded-xl bg-brand px-8 py-4 font-hero text-lg font-bold text-white shadow-overlay">
        Next one is you
      </p>
    </div>
  );
}

function WallEmpty({ title, body, action }: { title: string; body: string; action: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-6 rounded-2xl bg-white p-8 ring-1 ring-rule-strong sm:p-12 md:flex-row md:items-center md:justify-between">
      <div className="max-w-2xl">
        <h2 className="font-hero text-3xl font-bold leading-tight tracking-tight text-ink sm:text-5xl">{title}</h2>
        <p className="mt-4 text-sm text-ink-soft">{body}</p>
      </div>
      <div className="shrink-0">{action}</div>
    </div>
  );
}

function CelebrationCard({ c, featured = false }: { c: Celebration; featured?: boolean }) {
  return (
    <article className={`flex flex-col gap-3 rounded-2xl p-6 ${featured ? "bg-plum text-white" : "bg-white ring-1 ring-rule"}`}>
      <span className={`self-start rounded-full px-2.5 py-1 text-xs font-semibold ${featured ? "bg-white/15 text-white" : "bg-lilac text-plum"}`}>
        {AWARD_LABELS[c.awardType] ?? c.awardType}
      </span>

      <h3 className={`font-hero font-bold leading-snug ${featured ? "text-xl text-white sm:text-2xl" : "text-lg text-ink"}`}>
        {c.opportunityTitle}
      </h3>
      {c.opportunityProvider && <p className={`text-sm ${featured ? "text-white/80" : "text-slate"}`}>{c.opportunityProvider}</p>}

      <blockquote className={`flex-1 text-base leading-relaxed ${featured ? "text-white/90" : "text-ink-soft"}`}>
        &ldquo;{c.message}&rdquo;
      </blockquote>

      <div className={`flex items-center gap-2.5 border-t pt-3 ${featured ? "border-white/15" : "border-rule"}`}>
        {c.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.photoUrl} alt={`Photo of ${c.displayName}`} width={32} height={32} loading="lazy" className="h-8 w-8 shrink-0 rounded-full object-cover" />
        ) : (
          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${featured ? "bg-white/15 text-white" : "bg-lilac text-plum"}`}>
            {c.displayName.charAt(0).toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <p className={`truncate text-sm font-semibold leading-none ${featured ? "text-white" : "text-ink"}`}>{c.displayName}</p>
          {c.country && <p className={`mt-1 text-sm ${featured ? "text-white/70" : "text-slate"}`}>{c.country}</p>}
        </div>
        <p className={`ml-auto shrink-0 text-sm ${featured ? "text-white/70" : "text-slate"}`}>
          {new Date(c.createdAt).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}
        </p>
      </div>
    </article>
  );
}
