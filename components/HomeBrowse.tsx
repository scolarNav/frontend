"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Search, SearchX, SlidersHorizontal } from "lucide-react";
import { api } from "@/lib/api";
import type { Pagination } from "@/lib/opportunities";
import { opportunityPath } from "@/lib/paths";
import { levelByValue, typeByValue } from "@/lib/taxonomy";
import type { Opportunity } from "@/lib/types";
import { ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/Skeleton";

export const PREVIEW_SIZE = 6;

const LEVELS = [
  { value: "", label: "All" },
  { value: "undergraduate", label: "Undergraduate" },
  { value: "masters", label: "Master's" },
  { value: "phd", label: "PhD" },
  { value: "professional", label: "Professional" },
];

type Page = { opportunities: Opportunity[]; pagination: Pagination };

/** Link into the full catalogue, carrying over what the student typed or picked here. */
function discoverHref(q: string, level: string) {
  const p = new URLSearchParams();
  if (q.trim()) p.set("q", q.trim());
  if (level) p.set("level", level);
  const qs = p.toString();
  return qs ? `/discover?${qs}` : "/discover";
}

const chip = (active: boolean) =>
  `inline-flex min-h-touch items-center rounded-full px-4 text-sm transition-colors ${
    active ? "bg-plum font-semibold text-white" : "text-ink-soft ring-1 ring-inset ring-control hover:bg-lilac hover:text-plum"
  }`;

/**
 * Home page preview of the catalogue: the open opportunities closing soonest (the API's default order),
 * narrowed by a search box and degree-level chips. The full catalogue, filters and For you live on /discover.
 */
export default function HomeBrowse({ initial }: { initial: Page | null }) {
  const [q, setQ] = useState("");
  const [level, setLevel] = useState("");
  const [data, setData] = useState<Page | null>(initial);
  const [loading, setLoading] = useState(!initial);
  const [error, setError] = useState<string | null>(null);
  // The server rendered the unfiltered preview; only fetch once the student changes something.
  const skipFirst = useRef(!!initial);

  async function load(query: string, lvl: string) {
    setLoading(true);
    setError(null);
    try {
      const p = new URLSearchParams({ openOnly: "true", excludeType: "incubator", page: "1", limit: String(PREVIEW_SIZE) });
      if (query.trim()) p.set("q", query.trim());
      if (lvl) p.set("degreeLevel", lvl);
      setData(await api.get<Page>(`/opportunities?${p}`, { auth: false }));
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Couldn't load opportunities right now.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (skipFirst.current) {
      skipFirst.current = false;
      return;
    }
    const t = setTimeout(() => load(q, level), 300);
    return () => clearTimeout(t);
  }, [q, level]);

  const list = data?.opportunities ?? [];
  const total = data?.pagination.total ?? 0;
  const filtered = !!(q.trim() || level);

  return (
    <section aria-labelledby="browse-heading" className="mx-auto w-full max-w-6xl px-4 pt-16 sm:px-6 sm:pt-24">
      <h2 id="browse-heading" className="font-hero text-3xl font-bold tracking-tight text-ink sm:text-5xl">Browse opportunities</h2>

      <form
        role="search"
        onSubmit={(e) => e.preventDefault()}
        className="mt-8 flex items-center gap-2 rounded-xl bg-white pl-4 pr-1 shadow-raised ring-1 ring-rule"
      >
        <Search size={18} className="shrink-0 text-slate" aria-hidden="true" />
        <label htmlFor="home-q" className="sr-only">Search by title, provider or keyword</label>
        <input
          id="home-q"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by title, provider or keyword"
          className="min-h-touch min-w-0 flex-1 bg-transparent text-base text-ink placeholder:text-slate focus:outline-none"
        />
        <Link
          href={discoverHref(q, level)}
          aria-label="More filters on the full catalogue"
          title="More filters"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-slate transition-colors hover:bg-surface-2 hover:text-ink"
        >
          <SlidersHorizontal size={18} aria-hidden="true" />
        </Link>
      </form>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-slate" aria-live="polite">
          {loading ? "Loading" : error ? "" : `${list.length} shown of ${total.toLocaleString("en-GB")} open`}
        </p>
        <div role="group" aria-label="Degree level" className="flex flex-wrap gap-2">
          {LEVELS.map((l) => (
            <button key={l.value || "all"} type="button" aria-pressed={level === l.value} onClick={() => setLevel(l.value)} className={chip(level === l.value)}>
              {l.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6">
        {loading && (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
            {Array.from({ length: PREVIEW_SIZE }, (_, i) => (
              <li key={i} className="space-y-4 rounded-2xl bg-white p-5 ring-1 ring-rule">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-5 w-4/5" />
                <Skeleton className="h-4 w-1/2" />
              </li>
            ))}
          </ul>
        )}

        {error && !loading && <ErrorState className="bg-white ring-1 ring-rule" title="Could not load opportunities" message={error} onRetry={() => load(q, level)} />}

        {!loading && !error && list.length === 0 && (
          <div className="flex flex-col items-start gap-4 rounded-2xl bg-white p-8 ring-1 ring-rule sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <SearchX size={22} className="mt-0.5 shrink-0 text-slate" aria-hidden="true" />
              <div>
                <p className="font-hero text-lg font-semibold text-ink">Nothing open matches that yet.</p>
                <p className="mt-1 text-sm text-ink-soft">Try a wider search, or look in the full catalogue, which includes upcoming dates.</p>
              </div>
            </div>
            {filtered && (
              <button type="button" onClick={() => { setQ(""); setLevel(""); }} className="btn-secondary shrink-0">
                Clear search
              </button>
            )}
          </div>
        )}

        {!loading && !error && list.length > 0 && (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((o) => <PreviewCard key={o._id} o={o} />)}
          </ul>
        )}
      </div>

      <div className="mt-8 flex justify-end">
        <Link href={discoverHref(q, level)} className="btn-secondary">View all</Link>
      </div>
    </section>
  );
}

/** Closing within a week reads as urgent (red dot), otherwise open (green dot). The words carry the meaning too. */
function deadlineStatus(deadline?: string): { text: string; dot: string } | null {
  if (!deadline) return null;
  const days = Math.ceil((new Date(deadline).getTime() - Date.now()) / 86_400_000);
  if (days < 0) return null;
  if (days <= 7) return { text: days === 0 ? "Closes today" : `${days} day${days === 1 ? "" : "s"} left`, dot: "bg-danger" };
  const date = new Date(deadline).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Lagos" });
  return { text: `Closes ${date}`, dot: "bg-ok" };
}

function PreviewCard({ o }: { o: Opportunity }) {
  const type = typeByValue(o.type)?.label;
  const level = o.degreeLevel && o.degreeLevel !== "none" ? levelByValue(o.degreeLevel)?.label : undefined;
  const status = deadlineStatus(o.deadline);
  const where = o.country && o.country !== "Multiple" ? o.country : "Several countries";

  return (
    <li>
      <Link
        href={opportunityPath(o)}
        className="group flex h-full flex-col rounded-2xl bg-white p-5 shadow-raised ring-1 ring-rule-strong transition-transform duration-200 ease-out hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
      >
        <div className="flex flex-wrap gap-1.5">
          {type && <span className="rounded-full bg-lilac px-2.5 py-1 text-xs font-semibold text-plum">{type}</span>}
          {level && <span className="rounded-full bg-lilac px-2.5 py-1 text-xs font-semibold text-plum">{level}</span>}
        </div>
        <h3 className="mt-3 line-clamp-2 flex-1 font-hero text-lg font-semibold leading-snug text-ink transition-colors group-hover:text-plum">
          {o.title}
        </h3>
        <div className="mt-5 flex items-center justify-between gap-3 text-sm">
          <span className="truncate text-slate">{where}</span>
          {status && (
            <span className="flex shrink-0 items-center gap-1.5 text-ink-soft">
              <span aria-hidden="true" className={`h-2 w-2 rounded-full ${status.dot}`} />
              {status.text}
            </span>
          )}
        </div>
      </Link>
    </li>
  );
}
