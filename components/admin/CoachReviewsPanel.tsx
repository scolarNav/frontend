"use client";

import { useCallback, useEffect, useState } from "react";
import { Star } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { Skeleton } from "@/components/ui/Skeleton";
import { Alert, EmptyState, ErrorState } from "@/components/ui/States";

type Filter = "reported" | "hidden" | "all";

interface AdminReview {
  _id: string;
  rating: number;
  ratingComment?: string;
  ratedAt?: string;
  updatedAt: string;
  reviewPublic?: boolean;
  reviewHidden?: boolean;
  reviewReports: { userId: { fullName: string; email: string } | null; reason: string; at: string }[];
  coachReply?: { text: string; at: string };
  userId: { fullName: string; email: string } | null;
  coachId: { _id: string; name: string } | null;
  opportunityId: { title: string } | null;
}

const CARD = "rounded-3xl bg-white p-5 sm:p-6";
const when = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");

export default function CoachReviewsPanel() {
  const [filter, setFilter] = useState<Filter>("reported");
  const [rows, setRows] = useState<AdminReview[] | null>(null);
  const [reported, setReported] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(() => {
    setRows(null);
    setError(null);
    api.get<{ reviews: AdminReview[]; reported: number }>(`/admin/coach-reviews?filter=${filter}`)
      .then((d) => { setRows(d.reviews); setReported(d.reported); })
      .catch((e) => setError(e instanceof ApiError ? e.message : "Could not load reviews."));
  }, [filter]);
  useEffect(load, [load]);

  async function moderate(r: AdminReview, hidden: boolean) {
    const verb = hidden ? "Hide" : r.reviewHidden ? "Restore" : "Keep";
    if (!window.confirm(`${verb} this ${r.rating}-star review of ${r.coachId?.name ?? "the coach"}?${hidden ? " It will stop counting towards their rating." : ""}`)) return;
    setBusy(r._id);
    setActionError(null);
    try {
      await api.patch(`/admin/coach-reviews/${r._id}`, { hidden, clearReports: true });
      load();
    } catch (e) {
      setActionError(e instanceof ApiError ? e.message : "Could not update the review.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <section className={CARD}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="max-w-xl text-sm text-slate">Hide a review that is abusive, fake or about the wrong coach. Hidden reviews stop counting towards the rating.</p>
          </div>
          <div role="tablist" aria-label="Filter" className="inline-flex gap-1 rounded-2xl bg-lilac p-1">
            {([
              { k: "reported", label: `Reported (${reported})` },
              { k: "hidden", label: "Hidden" },
              { k: "all", label: "All" },
            ] as { k: Filter; label: string }[]).map(({ k, label }) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={filter === k}
                onClick={() => setFilter(k)}
                className={`min-h-touch rounded-xl px-4 text-sm font-semibold transition-colors ${filter === k ? "bg-plum text-white" : "text-ink-soft hover:bg-white"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {actionError && <Alert variant="danger">{actionError}</Alert>}

      {error ? (
        <ErrorState className="bg-white" message={error} onRetry={load} />
      ) : rows === null ? (
        <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 w-full rounded-3xl" />)}</div>
      ) : rows.length === 0 ? (
        <EmptyState className="bg-white" title={filter === "reported" ? "No reported reviews" : filter === "hidden" ? "No hidden reviews" : "No reviews yet"} />
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r._id} className={CARD}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-ink">
                    {r.coachId?.name ?? "Deleted coach"}
                    <span className="font-normal text-slate"> · from {r.userId?.fullName ?? "deleted account"} ({r.userId?.email}) · {r.opportunityId?.title}</span>
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-sm text-ink" aria-label={`${r.rating} out of 5`}>
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} size={14} aria-hidden="true" className={s <= r.rating ? "fill-brand text-brand" : "text-rule-strong"} />
                    ))}
                    <span className="ml-2 text-slate">{when(r.ratedAt ?? r.updatedAt)}</span>
                    {!r.reviewPublic && r.ratingComment && <span className="ml-2 badge">Private comment</span>}
                    {r.reviewHidden && <span className="ml-2 badge badge-warn">Hidden</span>}
                  </p>
                </div>
                <div className="flex gap-2">
                  {r.reviewHidden ? (
                    <button type="button" onClick={() => moderate(r, false)} disabled={busy === r._id} aria-busy={busy === r._id} className="btn-secondary btn-sm">Restore</button>
                  ) : (
                    <>
                      {r.reviewReports.length > 0 && (
                        <button type="button" onClick={() => moderate(r, false)} disabled={busy === r._id} className="btn-secondary btn-sm">Keep it</button>
                      )}
                      <button type="button" onClick={() => moderate(r, true)} disabled={busy === r._id} aria-busy={busy === r._id} className="btn-danger btn-sm">Hide</button>
                    </>
                  )}
                </div>
              </div>
              {r.ratingComment && <p className="mt-3 whitespace-pre-line break-words text-base text-ink">{r.ratingComment}</p>}
              {r.coachReply?.text && <p className="mt-2 rounded-2xl bg-lilac p-3 text-sm text-ink-soft"><span className="font-semibold text-plum">Coach reply:</span> {r.coachReply.text}</p>}
              {r.reviewReports.length > 0 && (
                <div className="mt-3 rounded-2xl bg-danger-soft p-3">
                  <p className="text-sm font-semibold text-danger">Reported {r.reviewReports.length} time{r.reviewReports.length === 1 ? "" : "s"}</p>
                  <ul className="mt-1 space-y-1 text-sm text-ink">
                    {r.reviewReports.map((rep, i) => (
                      <li key={i}>&ldquo;{rep.reason}&rdquo; <span className="text-slate">({rep.userId?.fullName ?? "someone"}, {when(rep.at)})</span></li>
                    ))}
                  </ul>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
