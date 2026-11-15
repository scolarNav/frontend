"use client";

import { Suspense, useEffect, useState } from "react";
import { hasAiAccess } from "@/lib/plan";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Bookmark, ChevronDown, LogOut, Trophy } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { Opportunity, SavedOpportunity, ReadinessScore } from "@/lib/types";
import { opportunityPath } from "@/lib/paths";
import ReadinessScoreCard, { ReadinessActions } from "@/components/ReadinessScoreCard";
import ReferralCard from "@/components/ReferralCard";
import { Alert, EmptyState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/Skeleton";

const STATUS_LABELS: Record<string, string> = {
  interested: "Interested",
  in_progress: "In progress",
  submitted: "Submitted",
  awarded: "Awarded",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

// Pipeline stages and the token classes that colour them. Each stage is also named in the legend.
const PIPELINE = [
  { key: "interested", label: "Saved", bar: "bg-brand" },
  { key: "in_progress", label: "In progress", bar: "bg-plum" },
  { key: "submitted", label: "Submitted", bar: "bg-info" },
  { key: "awarded", label: "Won", bar: "bg-ok" },
];

const CARD = "rounded-3xl bg-white p-6 sm:p-8";
const PILL_BTN = "inline-flex min-h-touch items-center rounded-xl bg-rule px-4 text-sm text-ink transition-colors hover:bg-rule-strong";

function DashboardSkeleton() {
  return (
    <div className="min-h-screen bg-lilac px-4 py-8 sm:px-8 sm:py-12" role="status" aria-label="Loading your dashboard">
      <Skeleton className="h-7 w-64" />
      <Skeleton className="mt-2 h-4 w-40" />
      <div className="mt-10 grid grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => (
          <div key={i} aria-hidden="true" className={`${CARD} space-y-4`}>
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-12 w-12" />
          </div>
        ))}
      </div>
      <div className={`${CARD} mt-6 space-y-4`} aria-hidden="true">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-24 w-full" />
      </div>
    </div>
  );
}

function DashboardContent() {
  const { user, loading: authLoading, refreshUser, logout } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const coachingPaid = searchParams.get("coaching_paid") === "1";

  const [details, setDetails] = useState<Record<string, Opportunity>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [readiness, setReadiness] = useState<ReadinessScore | null>(user?.readinessCache ?? null);
  const [readinessLoading, setReadinessLoading] = useState(false);
  const [readinessError, setReadinessError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) router.push("/login");
  }, [authLoading, user, router]);

  // An approved coach's home is the coach portal. "Student dashboard" in their sidebar (?view=student) keeps this
  // page reachable for scholarships they are still applying for.
  const [studentView, setStudentView] = useState<boolean | null>(null);
  useEffect(() => {
    setStudentView(new URLSearchParams(window.location.search).get("view") === "student");
  }, []);
  useEffect(() => {
    if (!user?.isCoach || studentView !== false) return;
    router.replace(user.coachWelcomePending ? "/coaches/dashboard?welcome=1" : "/coaches/dashboard");
  }, [user?.isCoach, user?.coachWelcomePending, studentView, router]);

  useEffect(() => {
    if (!user) return;
    if (user.readinessCache) setReadiness(user.readinessCache);

    async function loadDetails() {
      try {
        const ids = user!.savedOpportunities.map((s) => s.opportunity).join(",");
        const { opportunities } = await api.get<{ opportunities: Opportunity[] }>(
          `/opportunities/batch?ids=${ids}`
        );
        const map: Record<string, Opportunity> = {};
        opportunities.forEach((o) => { map[o._id] = o; });
        setDetails(map);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Couldn't load your saved opportunities.");
      } finally {
        setLoading(false);
      }
    }

    if (user.savedOpportunities.length > 0) {
      loadDetails();
    } else {
      setLoading(false);
    }
  }, [user]);

  async function loadReadiness() {
    setReadinessLoading(true);
    setReadinessError(null);
    try {
      const { readiness: r } = await api.get<{ readiness: ReadinessScore }>("/profile/readiness");
      setReadiness(r);
    } catch (err) {
      setReadinessError(err instanceof ApiError ? err.message : "Couldn't load readiness score.");
    } finally {
      setReadinessLoading(false);
    }
  }

  async function refreshReadiness() {
    setReadinessLoading(true);
    setReadinessError(null);
    try {
      const { readiness: r } = await api.post<{ readiness: ReadinessScore }>("/profile/readiness/refresh");
      setReadiness(r);
    } catch (err) {
      setReadinessError(err instanceof ApiError ? err.message : "Couldn't refresh score.");
    } finally {
      setReadinessLoading(false);
    }
  }

  async function updateStatus(opportunityId: string, status: string) {
    try {
      await api.patch(`/opportunities/${opportunityId}/save`, { status });
      await refreshUser();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't update that status.");
    }
  }

  async function removeSaved(opportunityId: string) {
    try {
      await api.delete(`/opportunities/${opportunityId}/save`);
      await refreshUser();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't remove that opportunity.");
    }
  }

  // Coaches are on their way to the portal: don't flash the student dashboard first.
  if (authLoading || loading || (user?.isCoach && studentView !== true)) return <DashboardSkeleton />;

  if (!user) return null;

  const isPro = hasAiAccess(user);

  const isTrialing = user.subscription?.status === "trialing";
  const trialDaysLeft = (() => {
    if (!isTrialing || !user.subscription?.currentPeriodEnd) return null;
    const ms = new Date(user.subscription.currentPeriodEnd).getTime() - Date.now();
    return Math.max(0, Math.ceil(ms / (1000 * 60 * 60 * 24)));
  })();

  const activeApps = user.savedOpportunities.filter(
    (s) => s.status === "interested" || s.status === "in_progress"
  ).length;
  const submitted = user.savedOpportunities.filter((s) => s.status === "submitted").length;
  const won = user.savedOpportunities.filter((s) => s.status === "awarded").length;

  const awardedOpps = user.savedOpportunities.filter((s) => s.status === "awarded");

  const statusCounts: Record<string, number> = {};
  for (const s of user.savedOpportunities) statusCounts[s.status] = (statusCounts[s.status] ?? 0) + 1;
  const total = user.savedOpportunities.length;
  const pipeline = PIPELINE.filter(({ key }) => statusCounts[key]);

  const urgentDeadlines = user.savedOpportunities
    .map((s) => {
      const opp = details[s.opportunity];
      if (!opp?.deadline) return null;
      const days = Math.ceil((new Date(opp.deadline).getTime() - Date.now()) / 86400000);
      if (days < 0 || days > 60) return null;
      return { s, opp, days };
    })
    .filter(Boolean)
    .sort((a: any, b: any) => a.days - b.days)
    .slice(0, 3) as { s: SavedOpportunity; opp: Opportunity; days: number }[];

  const gaps: { label: string; href: string; cta: string }[] = [];
  if (!user.cvData) gaps.push({ label: "Upload your CV to unlock personalised matching, readiness scoring and tailored coaching.", href: "/cv", cta: "Upload CV" });
  if (!user.profile?.targetCountries?.length) gaps.push({ label: "Add target countries so we can show scholarships from where you want to study first.", href: "/profile", cta: "Set countries" });
  if (!user.profile?.targetFields?.length) gaps.push({ label: "Add your fields of study so recommendations match what you want to pursue.", href: "/profile", cta: "Add fields" });

  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="flex min-h-screen bg-lilac">
      <div className="min-w-0 flex-1 px-4 py-8 sm:px-8 sm:py-12">
        <div className="mx-auto max-w-5xl space-y-6">
          {/* Header */}
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-hero text-2xl font-bold text-ink">Welcome back, {user.fullName.split(" ")[0]}</h1>
              <p className="mt-1 text-sm text-slate">{today}</p>
            </div>
            <Link href="/discover" className="btn-brand">Find opportunities</Link>
          </header>

          {isTrialing && trialDaysLeft !== null && (
            <Alert variant="warn">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold">
                    {trialDaysLeft === 0
                      ? "Your free trial ends today"
                      : trialDaysLeft === 1
                        ? "1 day left on your free trial"
                        : `${trialDaysLeft} days left on your free trial`}
                  </p>
                  <p className="mt-0.5">
                    After the trial, Plus renews at the monthly price {user.subscription.gateway === "paystack" ? "through Paystack" : "by card"}. You can cancel any time before it ends.
                  </p>
                </div>
                <Link href="/billing" className="btn-secondary btn-sm shrink-0">
                  Manage subscription
                </Link>
              </div>
            </Alert>
          )}

          {coachingPaid && (
            <Alert variant="ok">
              <p className="font-semibold">Payment confirmed. Your coaching session is booked.</p>
              <p className="mt-0.5">Your coach will review your request and accept shortly. You will get an email once it is confirmed.</p>
            </Alert>
          )}

          {gaps.length > 0 && (
            <section aria-labelledby="setup-heading" className={CARD}>
              <h2 id="setup-heading" className="font-hero text-lg font-bold text-ink">Finish setting up</h2>
              <ul className="mt-3 divide-y divide-rule">
                {gaps.map((g) => (
                  <li key={g.label} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm leading-snug text-ink-soft">{g.label}</p>
                    <Link href={g.href} className={`${PILL_BTN} shrink-0 self-start font-semibold sm:self-auto`}>{g.cta}</Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Headline numbers */}
          <section aria-label="Your applications at a glance" className="grid grid-cols-3 gap-3 sm:gap-6">
            {[
              { label: "Active", value: activeApps },
              { label: "Submitted", value: submitted },
              { label: "Won", value: won },
            ].map(({ label, value }) => (
              <div key={label} className="flex flex-col-reverse rounded-3xl bg-white p-4 sm:p-8">
                <p className="mt-1 font-hero text-4xl font-bold leading-none text-ink sm:text-6xl">{value}</p>
                <h2 className="text-sm text-ink sm:text-lg">{label}</h2>
              </div>
            ))}
          </section>

          {/* Pipeline and deadlines */}
          {total > 0 && (
            <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className={CARD}>
                <h2 className="font-hero text-lg font-bold text-ink">Application pipeline</h2>
                <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-rule" role="img" aria-label="Share of saved opportunities by stage">
                  {pipeline.map(({ key, bar }) => (
                    <div key={key} className={bar} style={{ width: `${((statusCounts[key] ?? 0) / total) * 100}%` }} />
                  ))}
                </div>
                <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
                  {pipeline.map(({ key, label, bar }) => (
                    <li key={key} className="flex items-center gap-2 text-base text-ink">
                      <span className={`h-2.5 w-2.5 rounded-full ${bar}`} aria-hidden="true" />
                      {label}
                      <span className="font-bold">{statusCounts[key]}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className={CARD}>
                <h2 className="font-hero text-lg font-bold text-ink">Upcoming deadlines</h2>
                {urgentDeadlines.length === 0 ? (
                  <p className="mt-3 text-base text-slate">No deadlines in the next 60 days.</p>
                ) : (
                  <ul className="mt-4 space-y-3">
                    {urgentDeadlines.map(({ s, opp, days }) => (
                      <li key={s.opportunity} className="flex items-center justify-between gap-3">
                        <Link href={opportunityPath(opp)} className="min-w-0 truncate text-sm font-medium text-ink hover:text-plum hover:underline">{opp.title}</Link>
                        <span className={`badge shrink-0 ${days <= 7 ? "badge-danger" : days <= 14 ? "badge-warn" : ""}`}>
                          {days === 0 ? "Today" : days === 1 ? "Tomorrow" : `${days} days`}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <Link href="/deadlines" className="mt-3 inline-flex min-h-touch items-center text-base text-ink underline underline-offset-4 hover:text-plum">View all deadlines</Link>
              </div>
            </section>
          )}

          {/* Readiness */}
          <section aria-label="Scholarship readiness">
            {!user.cvData ? (
              <div className={CARD}>
                <h2 className="font-hero text-xl font-bold text-ink">Upload your CV to unlock your readiness score</h2>
                <p className="mt-2 text-sm text-slate">Your score shows where you stand and what to fix before you apply.</p>
                <Link href="/cv" className="btn-brand mt-5">Upload CV</Link>
              </div>
            ) : readiness ? (
              <ReadinessScoreCard readiness={readiness} onRefresh={refreshReadiness} refreshing={readinessLoading} />
            ) : (
              <div className={CARD}>
                <h2 className="font-hero text-xl font-bold text-ink">Application readiness</h2>
                <p className="mb-5 mt-2 text-sm text-ink-soft">Generate your personalised readiness score to see where you stand and what to improve.</p>
                {readinessError && <Alert variant="danger" className="mb-3">{readinessError}</Alert>}
                <button type="button" onClick={loadReadiness} disabled={readinessLoading} aria-busy={readinessLoading} className="btn-brand">
                  {readinessLoading ? "Calculating" : "Calculate my score"}
                </button>
              </div>
            )}
          </section>

          {/* Top actions sit in the right panel on wide screens and here otherwise */}
          {readiness && (
            <section aria-labelledby="actions-heading-inline" className={`${CARD} xl:hidden`}>
              <h2 id="actions-heading-inline" className="font-hero text-lg font-bold text-ink">Top actions right now</h2>
              <div className="mt-5">
                <ReadinessActions readiness={readiness} />
              </div>
            </section>
          )}

          {/* Win banner */}
          {awardedOpps.length > 0 && (
            <section className="rounded-3xl bg-plum p-6 text-white sm:p-8">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="flex-1">
                  <Trophy size={28} className="mb-2 text-brand" aria-hidden="true" />
                  <h2 className="font-hero text-xl font-bold">
                    You marked {awardedOpps.length === 1 ? "a scholarship" : `${awardedOpps.length} scholarships`} as won
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-white/80">
                    Congratulations. Verify your award to get a verified winner badge and coach the next applicants, or share your story on the wins wall.
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-3">
                  <Link
                    href={awardedOpps.length === 1 ? `/verify-award?opportunityId=${awardedOpps[0].opportunity}&from=outcome` : "/verify-award?from=outcome"}
                    className="inline-flex min-h-touch items-center justify-center rounded-lg bg-white px-5 text-sm font-semibold text-plum transition-colors hover:bg-lilac focus-visible:outline-white"
                  >
                    Verify my award
                  </Link>
                  <Link href="/wins/share" className="btn-outline-light btn-sm focus-visible:outline-white">
                    Share my win
                  </Link>
                </div>
              </div>
            </section>
          )}

          {/* Saved opportunities */}
          <section aria-labelledby="saved-heading" className={CARD}>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-rule-strong pb-4">
              <h2 id="saved-heading" className="font-hero text-lg font-bold text-ink">Saved opportunities</h2>
              <Link href="/deadlines" className="inline-flex min-h-touch items-center text-base text-ink underline underline-offset-4 hover:text-plum">View deadlines</Link>
            </div>

            {error && <Alert variant="danger" className="mt-4">{error}</Alert>}

            {user.savedOpportunities.length === 0 ? (
              <EmptyState
                className="mt-6 bg-white"
                icon={Bookmark}
                title="Nothing saved yet"
                description="Save opportunities you like and they will appear here with their deadlines and status."
                action={<Link href="/discover" className="btn-brand">Browse opportunities</Link>}
              />
            ) : (
              <ul className="divide-y divide-rule">
                {user.savedOpportunities.map((s: SavedOpportunity) => {
                  const opp = details[s.opportunity];
                  const days = opp?.deadline ? Math.ceil((new Date(opp.deadline).getTime() - Date.now()) / 86400000) : null;
                  const urgent = days !== null && days >= 0 && days <= 14;
                  return (
                    <li key={s.opportunity} className="py-5">
                      {opp ? (
                        <Link href={opportunityPath(opp)} className="text-lg text-ink transition-colors hover:text-plum hover:underline">
                          {opp.title}
                        </Link>
                      ) : (
                        <Skeleton className="h-6 w-56 max-w-full" />
                      )}
                      {(opp?.provider || (opp?.deadline && days !== null)) && (
                        <p className="mt-1 text-sm text-slate">
                          {opp?.provider}
                          {opp?.provider && opp?.deadline && days !== null && " · "}
                          {opp?.deadline && days !== null && (
                            <span className={urgent ? "font-semibold text-warn" : ""}>
                              {urgent && days <= 3
                                ? days === 0 ? "Closes today" : `${days} days left`
                                : `Due ${new Date(opp.deadline).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`}
                            </span>
                          )}
                        </p>
                      )}

                      <div className="mt-4 flex flex-wrap items-center gap-3">
                        <div className="relative">
                          <label className="sr-only" htmlFor={`status-${s.opportunity}`}>Status</label>
                          <select
                            id={`status-${s.opportunity}`}
                            value={s.status}
                            onChange={(e) => updateStatus(s.opportunity, e.target.value)}
                            className={`${PILL_BTN} appearance-none pr-10`}
                          >
                            {Object.entries(STATUS_LABELS).map(([value, label]) => (
                              <option key={value} value={value}>{label}</option>
                            ))}
                          </select>
                          <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink" aria-hidden="true" />
                        </div>
                        <Link href={`/applications/${s.opportunity}`} className={PILL_BTN}>Open coaching</Link>
                        <Link href={`/interview?opportunity=${s.opportunity}`} className={PILL_BTN}>Practice interview</Link>
                        <button
                          type="button"
                          onClick={() => removeSaved(s.opportunity)}
                          aria-label={opp ? `Remove ${opp.title}` : "Remove"}
                          className="inline-flex min-h-touch items-center rounded-xl bg-danger-soft px-6 text-sm font-semibold text-danger transition-colors hover:bg-danger hover:text-white"
                        >
                          Remove
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <ReferralCard />

          {/* Sign out lives in the right panel on wide screens */}
          <div className="flex justify-end xl:hidden">
            <button type="button" onClick={logout} className="inline-flex min-h-touch items-center gap-2 rounded-xl bg-danger-soft px-6 text-sm font-semibold text-danger transition-colors hover:bg-danger hover:text-white">
              <LogOut size={16} aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      </div>

      {/* Right panel: what to do next, and sign out */}
      <aside aria-labelledby="actions-heading" className="hidden w-64 shrink-0 flex-col border-l border-plum/20 bg-white/40 px-5 py-10 xl:flex">
        <h2 id="actions-heading" className="font-hero text-base font-bold text-ink">Top actions right now</h2>
        <div className="mt-5 flex-1">
          <ReadinessActions readiness={user.cvData ? readiness : null} />
        </div>
        <div className="sticky bottom-8 mt-10 flex justify-center">
          <button type="button" onClick={logout} className="inline-flex min-h-touch items-center gap-2 rounded-xl bg-danger-soft px-6 text-sm font-semibold text-danger transition-colors hover:bg-danger hover:text-white">
            <LogOut size={16} aria-hidden="true" />
            Sign out
          </button>
        </div>
      </aside>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
