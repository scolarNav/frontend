"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { Opportunity, SavedOpportunity } from "@/lib/types";
import { Alert, EmptyState } from "@/components/ui/States";
import { CalendarDays, Check, ChevronDown } from "lucide-react";
import { SkeletonPage } from "@/components/ui/Skeleton";
import { opportunityPath } from "@/lib/paths";

interface DeadlineEntry {
  saved: SavedOpportunity;
  opportunity: Opportunity;
  daysUntil: number | null;
}

const ALL_STATUSES: SavedOpportunity["status"][] = [
  "interested", "in_progress", "submitted", "awarded", "rejected", "withdrawn",
];

const STATUS_LABELS: Record<string, string> = {
  interested: "Interested",
  in_progress: "In progress",
  submitted: "Submitted",
  awarded: "Awarded",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

/** Urgency is words first (the badge text), colour second. */
function urgency(days: number | null): { label: string; badge: string } | null {
  if (days === null || days < 0) return null;
  const label = days === 0 ? "Due today" : days === 1 ? "Due tomorrow" : `${days} days left`;
  return { label, badge: days <= 7 ? "badge-danger" : days <= 30 ? "badge-warn" : "" };
}

const OUTLINE_BTN =
  "inline-flex min-h-touch items-center justify-center rounded-xl px-5 text-sm font-semibold text-ink ring-1 ring-inset ring-ink transition-colors hover:bg-lilac";
const PILL = "inline-flex min-h-touch items-center rounded-xl bg-rule px-4 text-sm text-ink transition-colors hover:bg-rule-strong";

export default function DeadlinesPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [entries, setEntries] = useState<DeadlineEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) router.push("/login");
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!user || user.savedOpportunities.length === 0) {
      setLoading(false);
      return;
    }

    async function load() {
      try {
        const ids = user!.savedOpportunities.map((s) => s.opportunity).join(",");
        const { opportunities } = await api.get<{ opportunities: Opportunity[] }>(
          `/opportunities/batch?ids=${ids}`
        );
        const oppMap = new Map(opportunities.map((o) => [o._id, o]));

        const results: DeadlineEntry[] = user!.savedOpportunities.map((s) => {
          const opportunity = oppMap.get(s.opportunity);
          if (!opportunity) return null;
          const deadline = opportunity.deadline;
          const daysUntil = deadline
            ? Math.ceil((new Date(deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
            : null;
          return { saved: s, opportunity, daysUntil };
        }).filter(Boolean) as DeadlineEntry[];

        const sorted = results.sort((a, b) => {
          if (a.daysUntil === null && b.daysUntil === null) return 0;
          if (a.daysUntil === null) return 1;
          if (b.daysUntil === null) return -1;
          return a.daysUntil - b.daysUntil;
        });

        setEntries(sorted);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Couldn't load deadlines.");
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [user]);

  async function updateStatus(opportunityId: string, status: SavedOpportunity["status"]) {
    setUpdatingId(opportunityId);
    setError(null);
    try {
      await api.patch(`/opportunities/${opportunityId}/save`, { status });
      setEntries((prev) =>
        prev.map((e) =>
          e.saved.opportunity === opportunityId
            ? { ...e, saved: { ...e.saved, status } }
            : e
        )
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't update that status. Please try again.");
    } finally {
      setUpdatingId(null);
    }
  }

  if (authLoading || loading) return <SkeletonPage variant="list" />;

  if (!user) return null;

  const upcoming = entries.filter((e) => e.daysUntil !== null && e.daysUntil >= 0 && e.saved.status !== "submitted" && e.saved.status !== "withdrawn");
  const submitted = entries.filter((e) => e.saved.status === "submitted");
  const closed = entries.filter((e) => e.daysUntil !== null && e.daysUntil < 0 && e.saved.status !== "submitted");
  const noDeadline = entries.filter((e) => e.daysUntil === null && e.saved.status !== "submitted");

  return (
    <div className="min-h-screen bg-lilac px-4 py-10 sm:px-8 sm:py-16">
      <div className="mx-auto max-w-4xl">
        <header className="font-hero">
          <p className="text-base text-ink-soft">Your calendar</p>
          <h1 className="mt-1 text-5xl font-bold leading-none tracking-tight text-ink sm:text-7xl">Deadlines</h1>
          <p className="mt-4 text-sm text-ink-soft sm:text-base">Every deadline for every opportunity you are tracking, sorted by urgency.</p>
        </header>

        {error && <Alert variant="danger" className="mt-6">{error}</Alert>}

        {entries.length === 0 ? (
          <EmptyState
            className="mt-10 bg-white"
            icon={CalendarDays}
            title="No deadlines to track yet"
            description="Save an opportunity and its deadline will show up here."
            action={<Link href="/discover" className="btn-brand">Browse opportunities</Link>}
          />
        ) : (
          <div className="mt-10 space-y-12">
            {upcoming.length > 0 && <Section title="Upcoming" entries={upcoming} showUrgency onUpdateStatus={updateStatus} updatingId={updatingId} />}
            {submitted.length > 0 && <Section title="Submitted" entries={submitted} onUpdateStatus={updateStatus} updatingId={updatingId} />}
            {closed.length > 0 && <Section title="Closed" entries={closed} onUpdateStatus={updateStatus} updatingId={updatingId} />}
            {noDeadline.length > 0 && <Section title="No deadline listed" entries={noDeadline} onUpdateStatus={updateStatus} updatingId={updatingId} />}
          </div>
        )}
      </div>
    </div>
  );
}

function Section({
  title,
  entries,
  showUrgency,
  onUpdateStatus,
  updatingId,
}: {
  title: string;
  entries: DeadlineEntry[];
  showUrgency?: boolean;
  onUpdateStatus: (id: string, status: SavedOpportunity["status"]) => void;
  updatingId: string | null;
}) {
  return (
    <section aria-label={title}>
      <h2 className="mb-4 font-hero text-lg font-bold text-ink">
        {title} <span className="text-base font-normal text-slate">({entries.length})</span>
      </h2>
      <ul className="space-y-6">
        {entries.map(({ saved, opportunity, daysUntil }) => {
          const busy = updatingId === saved.opportunity;
          const u = showUrgency ? urgency(daysUntil) : null;
          const isSubmitted = saved.status === "submitted";
          return (
            <li key={saved.opportunity} className="rounded-3xl bg-white p-6 sm:px-10 sm:py-8">
              {/* Title and the two tools */}
              <div className="flex flex-col gap-4 border-b border-rule-strong pb-5 sm:flex-row sm:items-start sm:justify-between">
                <Link href={opportunityPath(opportunity)} className="min-w-0 font-hero text-lg font-bold leading-snug text-ink transition-colors hover:text-plum hover:underline sm:max-w-md">
                  {opportunity.title}
                </Link>
                <div className="flex shrink-0 gap-3">
                  <Link href={`/applications/${saved.opportunity}`} className={OUTLINE_BTN}>Coaching</Link>
                  <Link href={`/interview?opportunity=${saved.opportunity}`} className={OUTLINE_BTN}>Practice</Link>
                </div>
              </div>

              <p className="mt-5 text-base text-ink">
                {[opportunity.provider, opportunity.country].filter(Boolean).join(" · ")}
              </p>
              {opportunity.deadline && (
                <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-ink-soft">
                  <span className={daysUntil !== null && daysUntil < 0 ? "line-through" : ""}>
                    {daysUntil !== null && daysUntil < 0 ? "Closed" : "Closes"}{" "}
                    {new Date(opportunity.deadline).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                  </span>
                  {u && <span className={`badge ${u.badge}`}>{u.label}</span>}
                </p>
              )}

              {/* Status, and a one-tap "submitted" */}
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <div className="relative">
                  <label className="sr-only" htmlFor={`dl-status-${saved.opportunity}`}>Status of {opportunity.title}</label>
                  <select
                    id={`dl-status-${saved.opportunity}`}
                    value={saved.status}
                    disabled={busy}
                    onChange={(e) => onUpdateStatus(saved.opportunity, e.target.value as SavedOpportunity["status"])}
                    className={`${PILL} appearance-none pr-10 disabled:opacity-60`}
                  >
                    {ALL_STATUSES.map((s) => (
                      <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                    ))}
                  </select>
                  <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink" aria-hidden="true" />
                </div>
                {isSubmitted ? (
                  <span className="inline-flex min-h-touch items-center gap-1.5 rounded-xl bg-ok-soft px-4 text-sm font-semibold text-ok">
                    <Check size={16} aria-hidden="true" />
                    Submitted
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onUpdateStatus(saved.opportunity, "submitted")}
                    disabled={busy}
                    aria-busy={busy}
                    className="btn-brand"
                  >
                    {busy ? "Saving" : "Mark as submitted"}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
