"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { CoachReviewsResponse, HumanCoach } from "@/lib/types";
import { BadgeCheck, Compass, ExternalLink, FileText, Flag } from "lucide-react";
import { SkeletonPage } from "@/components/ui/Skeleton";
import { Alert, EmptyState } from "@/components/ui/States";
import { CoachAvatar, CredentialBadge, RatingLine, StarRow } from "@/components/CoachBits";

const SESSION_TYPES = [
  {
    Icon: Compass,
    type: "Strategy coaching",
    desc: "A focused session on your application strategy and positioning: what the committee is looking for, and how to close gaps in your profile.",
  },
  {
    Icon: FileText,
    type: "Document review",
    desc: "Detailed feedback on your essays, personal statement or supporting documents. Written notes delivered after the session.",
  },
];

const H2 = "font-hero text-2xl font-bold tracking-tight text-ink sm:text-3xl";
const monthYear = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { month: "long", year: "numeric" });

function Reviews({ coachId, coachName }: { coachId: string; coachName: string }) {
  const { user } = useAuth();
  const router = useRouter();
  const [data, setData] = useState<CoachReviewsResponse | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [reporting, setReporting] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [reportBusy, setReportBusy] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reported, setReported] = useState<Set<string>>(new Set());

  const load = useCallback(
    (p: number) => {
      setLoading(true);
      setFailed(false);
      api
        .get<CoachReviewsResponse>(`/coaches/${coachId}/reviews?page=${p}`, { auth: false })
        .then((d) => {
          setData((prev) => (p > 1 && prev ? { ...d, reviews: [...prev.reviews, ...d.reviews] } : d));
          setPage(p);
        })
        .catch(() => setFailed(true))
        .finally(() => setLoading(false));
    },
    [coachId]
  );
  useEffect(() => load(1), [load]);

  async function sendReport(reviewId: string) {
    if (reason.trim().length < 10) {
      setReportError("Tell us what is wrong with this review, in at least 10 characters.");
      return;
    }
    setReportBusy(true);
    setReportError(null);
    try {
      await api.post(`/coaches/reviews/${reviewId}/report`, { reason: reason.trim() });
      setReported((s) => new Set([...s, reviewId]));
      setReporting(null);
      setReason("");
    } catch (err) {
      setReportError(err instanceof ApiError ? err.message : "We couldn't send the report. Try again.");
    } finally {
      setReportBusy(false);
    }
  }

  const count = data?.rating.count ?? 0;
  const max = Math.max(1, ...Object.values(data?.breakdown ?? { 1: 0 }));

  return (
    <section className="mt-12" aria-labelledby="reviews-heading">
      <h2 id="reviews-heading" className={H2}>Reviews</h2>
      <p className="mt-2 text-sm text-slate">From students who completed a paid session with {coachName.split(" ")[0]}.</p>

      {failed && !data ? (
        <div role="alert" className="mt-5 rounded-3xl bg-white p-6 ring-1 ring-rule">
          <p className="text-sm text-ink-soft">We couldn&apos;t load the reviews.</p>
          <button type="button" onClick={() => load(1)} className="btn-secondary btn-sm mt-3">Try again</button>
        </div>
      ) : !data ? (
        <div className="mt-5 h-40 animate-pulse rounded-3xl bg-white ring-1 ring-rule" aria-label="Loading reviews" role="status" />
      ) : count === 0 ? (
        <p className="mt-5 rounded-3xl bg-white p-6 text-sm text-ink-soft ring-1 ring-rule">
          No reviews yet. Reviews appear here after students complete a session.
        </p>
      ) : (
        <div className="mt-5 grid gap-6 lg:grid-cols-3">
          {/* Summary */}
          <div className="rounded-3xl bg-white p-6 ring-1 ring-rule lg:self-start">
            {data.rating.average ? (
              <>
                <p className="font-hero text-5xl font-bold tabular-nums text-ink">{data.rating.average.toFixed(1)}</p>
                <div className="mt-2"><StarRow value={data.rating.average} size={18} /></div>
                <p className="mt-2 text-sm tabular-nums text-slate">{count} reviews</p>
              </>
            ) : (
              <>
                <p className="font-hero text-2xl font-bold text-ink">New coach</p>
                <p className="mt-2 text-sm text-slate">
                  {count} review{count === 1 ? "" : "s"} so far. We show an average once a coach has 3, so one review can&apos;t define anyone.
                </p>
              </>
            )}
            <dl className="mt-5 space-y-2">
              {[5, 4, 3, 2, 1].map((s) => {
                const n = data.breakdown[String(s)] ?? 0;
                return (
                  <div key={s} className="flex items-center gap-3 text-sm">
                    <dt className="w-14 shrink-0 tabular-nums text-ink-soft">{s} star{s === 1 ? "" : "s"}</dt>
                    <dd className="flex flex-1 items-center gap-3">
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-lilac" aria-hidden="true">
                        <span className="block h-full rounded-full bg-brand" style={{ width: `${(n / max) * 100}%` }} />
                      </span>
                      <span className="w-6 text-right tabular-nums text-slate">{n}</span>
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>

          {/* Written reviews */}
          <div className="lg:col-span-2">
            {data.reviews.length === 0 ? (
              <p className="rounded-3xl bg-white p-6 text-sm text-ink-soft ring-1 ring-rule">
                No written reviews yet. Students so far left a star rating only.
              </p>
            ) : (
              <ul className="space-y-4">
                {data.reviews.map((r) => (
                  <li key={r._id} className="rounded-3xl bg-white p-6 ring-1 ring-rule">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span role="img" aria-label={`${r.rating} out of 5`}><StarRow value={r.rating} size={16} /></span>
                      <span className="text-sm text-slate">{monthYear(r.ratedAt)}</span>
                    </div>
                    <p className="mt-3 whitespace-pre-line break-words text-base leading-relaxed text-ink">{r.comment}</p>
                    <p className="mt-3 text-sm text-slate">
                      {r.reviewer.firstName}
                      {r.reviewer.country ? `, ${r.reviewer.country}` : ""}
                      {r.scholarship ? ` · ${r.scholarship}` : ""}
                    </p>

                    {r.coachReply && (
                      <div className="mt-4 rounded-2xl bg-lilac p-4">
                        <p className="text-sm font-semibold text-plum">Reply from {coachName.split(" ")[0]}</p>
                        <p className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-ink-soft">{r.coachReply.text}</p>
                      </div>
                    )}

                    <div className="mt-3">
                      {reported.has(r._id) ? (
                        <p className="text-sm text-ok" role="status">Thanks. We will look at this review.</p>
                      ) : reporting === r._id ? (
                        <div className="mt-2">
                          <label htmlFor={`report-${r._id}`} className="label">What is wrong with this review?</label>
                          <textarea
                            id={`report-${r._id}`}
                            rows={3}
                            maxLength={500}
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            className="textarea"
                            placeholder="For example: it is about a different coach, or it shares personal details"
                            aria-describedby={reportError ? `report-err-${r._id}` : undefined}
                          />
                          {reportError && <p id={`report-err-${r._id}`} className="field-error">{reportError}</p>}
                          <div className="mt-3 flex flex-wrap gap-2">
                            <button type="button" onClick={() => sendReport(r._id)} disabled={reportBusy} aria-busy={reportBusy} className="btn-primary btn-sm">
                              {reportBusy ? "Sending" : "Send report"}
                            </button>
                            <button type="button" onClick={() => { setReporting(null); setReportError(null); }} className="btn-ghost btn-sm">Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (!user) { router.push(`/login?next=/coaches/${coachId}`); return; }
                            setReporting(r._id);
                            setReason("");
                            setReportError(null);
                          }}
                          className="inline-flex min-h-touch items-center gap-1.5 text-sm text-slate underline-offset-2 hover:text-ink hover:underline"
                        >
                          <Flag size={14} aria-hidden="true" />
                          Report this review
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {data.page < data.pages && (
              <button type="button" onClick={() => load(page + 1)} disabled={loading} aria-busy={loading} className="btn-secondary mt-4">
                {loading ? "Loading" : "Show more reviews"}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export default function CoachPublicProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();

  const [coach, setCoach] = useState<HumanCoach | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    if (!id) return;
    setLoading(true);
    setFailed(false);
    api.get<{ coach: HumanCoach }>(`/coaches/${id}`, { auth: false })
      .then((d) => setCoach(d.coach))
      .catch((err) => {
        if (err instanceof ApiError && err.status === 404) setNotFound(true);
        else setFailed(true);
      })
      .finally(() => setLoading(false));
  }, [id]);
  useEffect(load, [load]);

  if (loading) return <SkeletonPage variant="detail" />;

  if (failed) {
    return (
      <div className="page-narrow">
        <Alert variant="danger">We couldn&apos;t load this coach. <button type="button" onClick={load} className="font-semibold underline">Try again</button></Alert>
      </div>
    );
  }

  if (notFound || !coach) {
    return (
      <div className="page-narrow">
        <EmptyState
          className="bg-white ring-1 ring-rule"
          title="Coach not found"
          description="This profile may have been removed or is no longer active."
          action={<Link href="/coaches" className="btn-brand">See all coaches</Link>}
        />
      </div>
    );
  }

  const totalStudents = coach.totalSessions;
  const isOwnProfile = user?.isCoach;
  const firstName = coach.name.split(" ")[0];
  const bookHref = user ? `/coaches/${id}/book` : `/login?next=/coaches/${id}/book`;
  const credential = coach.credential === "alumni" ? "Scholarship winner" : "Selection panel member";

  const facts = [
    { value: `$${coach.sessionFeeUSD}`, label: "Per session" },
    { value: totalStudents > 0 ? String(totalStudents) : "New", label: totalStudents === 1 ? "Session completed" : totalStudents > 0 ? "Sessions completed" : "Coach on ScolarNav" },
    { value: coach.credentialYear ? String(coach.credentialYear) : coach.credential === "alumni" ? "Winner" : "Panel", label: coach.credentialYear ? `${credential}, year` : credential },
    { value: "48 hours", label: "Usual response time" },
  ];

  return (
    <>
      {/* Hero */}
      <section className="bg-plum text-white">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 pb-28 pt-12 sm:flex-row sm:items-center sm:px-6 sm:pb-32 sm:pt-16">
          <CoachAvatar coach={coach} size="xl" className="ring-4 ring-white/20" />

          <div className="min-w-0 flex-1 font-hero">
            <CredentialBadge coach={coach} onDark />
            <h1 className="mt-2 break-words text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl">{coach.name}</h1>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 font-sans">
              <RatingLine coach={coach} onDark />
              {coach.linkedIn && (
                <a href={coach.linkedIn} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-touch items-center gap-1 text-sm font-semibold text-white underline-offset-2 hover:underline focus-visible:outline-white">
                  LinkedIn
                  <ExternalLink size={14} aria-hidden="true" />
                </a>
              )}
            </div>
          </div>

          <div className="shrink-0">
            {isOwnProfile ? (
              <Link href="/coaches/dashboard" className="btn-outline-light focus-visible:outline-white">Your dashboard</Link>
            ) : (
              <Link href={bookHref} className="btn-brand focus-visible:outline-white">Book a session</Link>
            )}
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-5xl px-4 pb-8 sm:px-6">
        {/* Quick facts, overlapping the hero */}
        <dl className="relative z-10 -mt-14 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {facts.map((f) => (
            <div key={f.label} className="flex flex-col-reverse rounded-2xl bg-white p-5 shadow-raised ring-1 ring-rule">
              <dt className="mt-1 text-xs text-slate">{f.label}</dt>
              <dd className="font-hero text-2xl font-bold leading-tight tabular-nums text-ink sm:text-3xl">{f.value}</dd>
            </div>
          ))}
        </dl>

        {/* Verified awards */}
        {(coach.verifiedAwards?.length ?? 0) > 0 && (
          <section className="mt-12 rounded-3xl bg-ok-soft p-6 sm:p-8" aria-labelledby="verified-heading">
            <h2 id="verified-heading" className="flex items-center gap-2 font-hero text-xl font-bold text-ink">
              <BadgeCheck size={22} className="text-ok" aria-hidden="true" />
              Verified by ScolarNav
            </h2>
            <ul className="mt-3 space-y-1 text-base text-ink-soft">
              {coach.verifiedAwards!.map((a) => (
                <li key={`${a.opportunityId}-${a.awardYear}`}>
                  Won <span className="font-semibold text-ink">{a.scholarshipTitle}</span> ({a.awardYear}). Award checked {monthYear(a.verifiedAt)}.
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-slate">{firstName} sent us the award email or letter they received. We checked it, then deleted the file.</p>
          </section>
        )}

        {/* Bio */}
        <section className="mt-12 rounded-3xl bg-white p-6 ring-1 ring-rule sm:p-10" aria-labelledby="bio-heading">
          <h2 id="bio-heading" className={H2}>About {firstName}</h2>
          <p className="mt-4 max-w-prose whitespace-pre-line break-words text-base leading-relaxed text-ink-soft">{coach.bio}</p>
        </section>

        {/* Scholarships */}
        {coach.scholarships.length > 0 && (
          <section className="mt-12" aria-labelledby="schol-heading">
            <h2 id="schol-heading" className={H2}>Coaches for these scholarships</h2>
            <ul className="mt-5 flex flex-wrap gap-2">
              {coach.scholarships.map((s) => (
                <li key={s.opportunityId}>
                  <Link
                    href={`/opportunities/${s.opportunityId}`}
                    className="inline-flex min-h-touch items-center gap-1.5 rounded-full bg-lilac px-4 text-sm font-semibold text-plum transition-colors hover:bg-plum hover:text-white"
                  >
                    {s.verifiedWin && <BadgeCheck size={15} aria-hidden="true" />}
                    {s.opportunityTitle}
                    {s.verifiedWin && <span className="sr-only"> (verified win)</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <Reviews coachId={coach._id} coachName={coach.name} />

        {/* Session types */}
        <section className="mt-12" aria-labelledby="get-heading">
          <h2 id="get-heading" className={H2}>What you get</h2>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2">
            {SESSION_TYPES.map(({ Icon, type, desc }) => (
              <li key={type} className="rounded-2xl bg-lilac p-6">
                <Icon size={26} className="text-ink" aria-hidden="true" />
                <p className="mt-4 font-hero text-lg font-semibold text-ink">{type}</p>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">{desc}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Book CTA */}
        {!isOwnProfile && (
          <section className="mt-12 flex flex-col items-start gap-4 rounded-3xl bg-plum p-6 text-white sm:flex-row sm:items-center sm:p-8">
            <div className="flex-1">
              <p className="font-hero text-xl font-bold">Ready to work with {firstName}?</p>
              <p className="mt-1 text-sm text-white/80">${coach.sessionFeeUSD} per session · usually responds within 48 hours</p>
            </div>
            <Link href={bookHref} className="btn-brand shrink-0 focus-visible:outline-white">Book a session</Link>
          </section>
        )}
      </div>
    </>
  );
}
