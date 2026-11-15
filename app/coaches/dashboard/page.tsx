"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { BadgeCheck, ExternalLink, Search, Star } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { HumanCoach, CoachingBooking, Opportunity } from "@/lib/types";
import PhotoUpload from "@/components/PhotoUpload";
import { Alert, EmptyState, ErrorState } from "@/components/ui/States";
import { Skeleton, SkeletonHeader, SkeletonList } from "@/components/ui/Skeleton";
import { opportunityPath } from "@/lib/paths";
import StudentBrief from "@/components/StudentBrief";

// ─── Types ─────────────────────────────────────────────────────────────────

interface PortalBooking extends Omit<CoachingBooking, "userId" | "opportunityId" | "coachId"> {
  userId: { fullName: string };
  opportunityId?: { _id: string; title: string; country: string };
  coachNote?: string;
}

interface PortalStats {
  totalEarnings: number;
  completedSessions: number;
  pendingBookings: number;
}

interface PortalData {
  coach: HumanCoach & { applicationNote?: string; rejectionNote?: string };
  bookings: PortalBooking[];
  stats: PortalStats;
  /** average is null until 3 reviews (what students see); raw is the coach's own average. */
  rating?: { average: number | null; count: number; raw: number | null };
  wonScholarships?: WonScholarship[];
}

// ─── Constants ──────────────────────────────────────────────────────────────

type TabKey = "requested" | "accepted" | "completed" | "cancelled";

const TABS: { key: TabKey; label: string }[] = [
  { key: "requested", label: "Requested" },
  { key: "accepted", label: "Accepted" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
];

const STATUS_BADGE: Record<string, string> = {
  pending: "badge-warn",
  approved: "badge-ok",
  rejected: "badge-danger",
};

const STATUS_LABEL: Record<string, string> = {
  pending: "Pending review",
  approved: "Approved",
  rejected: "Not approved",
};

// Shared classes: white cards on the lilac page, grey pill for secondary actions, pink for declining.
const CARD = "rounded-3xl bg-white p-6 sm:p-8";
const PILL = "inline-flex min-h-touch items-center justify-center rounded-xl bg-rule px-4 text-sm font-semibold text-ink transition-colors hover:bg-rule-strong disabled:opacity-50";
const PILL_DANGER = "inline-flex min-h-touch items-center justify-center rounded-xl bg-danger-soft px-4 text-sm font-semibold text-danger transition-colors hover:bg-danger hover:text-white disabled:opacity-50";

// ─── Star rating display ─────────────────────────────────────────────────────

function StarRating({ rating }: { rating: number }) {
  return (
    <span className="flex gap-0.5" role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((s) => (
        <Star key={s} size={16} aria-hidden="true" className={s <= rating ? "fill-brand text-brand" : "text-control"} />
      ))}
    </span>
  );
}

// ─── Stat card ────────────────────────────────────────────────────────────────

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex min-w-0 flex-col-reverse rounded-3xl bg-white p-4 sm:p-8">
      <p className="mt-1 break-words font-hero text-2xl font-bold leading-tight text-ink sm:text-5xl sm:leading-none">{value}</p>
      <p className="text-xs text-ink sm:text-base">{label}</p>
    </div>
  );
}

function PortalSkeleton() {
  return (
    <div className="min-h-screen bg-lilac px-4 py-8 sm:px-8 sm:py-12" role="status" aria-label="Loading your coach portal">
      <SkeletonHeader withAction />
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} aria-hidden="true" className={`${CARD} space-y-3`}>
            <Skeleton className="h-9 w-16" />
            <Skeleton className="h-3 w-28" />
          </div>
        ))}
      </div>
      <SkeletonList rows={2} />
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function CoachDashboardPage() {
  const { user, loading: authLoading, refreshUser } = useAuth();
  const router = useRouter();
  const [welcome, setWelcome] = useState(false);

  const [data, setData] = useState<PortalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [noProfile, setNoProfile] = useState(false);

  const [activeTab, setActiveTab] = useState<TabKey>("requested");

  // Per-booking UI state
  const [scheduleInputs, setScheduleInputs] = useState<Record<string, string>>({});
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // ── Auth guard ──
  useEffect(() => {
    if (!authLoading && !user) router.push("/login?next=/coaches/dashboard");
  }, [authLoading, user, router]);

  // ── Fetch portal data ──
  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.get<PortalData>("/coaches/portal/me");
      setData(result);
      // Pre-populate note inputs from existing coach notes
      const notes: Record<string, string> = {};
      result.bookings.forEach((b) => {
        if (b.coachNote) notes[b._id] = b.coachNote;
      });
      setNoteInputs(notes);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setNoProfile(true);
      } else {
        setError(err instanceof ApiError ? err.message : "Failed to load your coach portal.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    fetchData();
  }, [user, fetchData]);

  // ── Booking action ──
  async function patchBooking(
    bookingId: string,
    body: { status?: string; scheduledAt?: string; coachNote?: string }
  ) {
    setActionLoading(bookingId);
    setActionError(null);
    try {
      const { booking } = await api.patch<{ booking: PortalBooking }>(
        `/coaches/portal/bookings/${bookingId}`,
        body
      );
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          bookings: prev.bookings.map((b) => (b._id === bookingId ? { ...b, ...booking } : b)),
        };
      });
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Action failed. Please try again.");
    } finally {
      setActionLoading(null);
    }
  }

  // First visit after approval: say hello once, and stop sending them here from the student dashboard.
  useEffect(() => {
    if (!data || data.coach.status !== "approved") return;
    const fromLink = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("welcome");
    if (user?.coachWelcomePending || fromLink) setWelcome(true);
    if (user?.coachWelcomePending) {
      api.post("/coaches/portal/welcomed").then(() => refreshUser()).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.coach.status, user?.coachWelcomePending]);

  // The portal is for approved coaches only. Applicants who are pending or rejected see their status on the apply page.
  const notApproved = !!data && data.coach.status !== "approved";
  useEffect(() => {
    if (notApproved) router.replace("/coaches/apply");
  }, [notApproved, router]);

  // ── Loading / error states ──
  if (authLoading || loading || notApproved) return <PortalSkeleton />;

  if (!user) return null;

  if (noProfile) {
    return (
      <div className="page-narrow">
        <EmptyState
          className="bg-white ring-1 ring-rule"
          title="No coach profile found"
          description="You do not have a coach profile yet. Apply to become a coach to use this portal."
          action={<Link href="/coaches/apply" className="btn-brand">Apply to be a coach</Link>}
        />
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-narrow">
        <ErrorState className="bg-white ring-1 ring-rule" title="Could not load your portal" message={error} onRetry={fetchData} />
      </div>
    );
  }

  if (!data) return null;

  const { coach, bookings, stats } = data;
  const tabBookings = bookings.filter((b) => b.status === activeTab);

  return (
    <div className="light-fields min-h-screen bg-lilac px-4 py-8 sm:px-8 sm:py-12">
      <div className="mx-auto max-w-5xl">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          {coach.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={coach.photoUrl} alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-white" />
          ) : (
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-plum font-hero text-xl font-bold text-white" aria-hidden="true">
              {coach.name[0]}
            </span>
          )}
          <div className="min-w-0">
            <p className="text-xs text-slate">Coach portal</p>
            <h1 className="truncate font-hero text-2xl font-bold text-ink">{coach.name}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate">
              <span className={`badge ${STATUS_BADGE[coach.status] ?? ""}`}>{STATUS_LABEL[coach.status] ?? coach.status}</span>
              {data.rating?.count ? (
                <span>
                  {data.rating.raw?.toFixed(1)} of 5 from {data.rating.count} review{data.rating.count === 1 ? "" : "s"}
                  {data.rating.average === null ? " (students see it from 3 reviews)" : ""}
                </span>
              ) : null}
            </p>
          </div>
        </div>
        <Link href={`/coaches/${coach._id}`} className="inline-flex min-h-touch items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-ink ring-1 ring-inset ring-rule-strong transition-colors hover:bg-lilac">
          Public profile
          <ExternalLink size={16} aria-hidden="true" />
        </Link>
      </header>

      <div className="space-y-6">
        {/* Stats */}
        {welcome && (
          <section className={`${CARD} flex flex-col gap-4 sm:flex-row sm:items-center`} aria-labelledby="welcome-heading">
            <div className="flex-1">
              <h2 id="welcome-heading" className="font-hero text-xl font-bold text-ink">Welcome to your coach portal</h2>
              <p className="mt-1 text-sm text-ink-soft">
                Your profile is live in the coach directory. Booking requests appear below, and we email you when one arrives. For scholarships you are still applying to yourself, use Switch to student view in the sidebar.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Link href={`/coaches/${coach._id}`} className="btn-brand btn-sm rounded-xl">See my public profile</Link>
              <button type="button" onClick={() => setWelcome(false)} className={PILL}>Dismiss</button>
            </div>
          </section>
        )}

        <WonScholarshipsSection items={data.wonScholarships ?? []} />

        <section aria-label="Your numbers" className="grid grid-cols-3 gap-3 sm:gap-6">
          <StatCard label="Pending requests" value={stats.pendingBookings} />
          <StatCard label="Sessions completed" value={stats.completedSessions} />
          <StatCard label="Total earned" value={`$${stats.totalEarnings.toLocaleString()}`} />
        </section>

        {/* Status notices */}
        {coach.status === "pending" && (
          <Alert variant="warn">
            <p className="font-semibold">Application under review</p>
            <p className="mt-0.5">The team will review your credentials and reach out within 3 business days. You will be notified by email once your profile is approved.</p>
          </Alert>
        )}

        {coach.status === "rejected" && (
          <Alert variant="danger">
            <p className="font-semibold">Application not approved</p>
            <p className="mt-0.5">
              {coach.rejectionNote || "Your coach application was not approved at this time. Please contact support for more information."}
            </p>
          </Alert>
        )}

        {coach.credential === "alumni" && !(coach.verifiedAwards?.length) && (
          <section className={`${CARD} flex flex-col gap-4 sm:flex-row sm:items-center`} aria-labelledby="verify-heading">
            <BadgeCheck size={32} className="shrink-0 text-ok" aria-hidden="true" />
            <div className="flex-1">
              <h2 id="verify-heading" className="font-hero text-lg font-bold text-ink">Add a verified winner badge</h2>
              <p className="mt-1 text-sm text-ink-soft">Students can filter for verified winners. Send us the award email or letter you received and we will add the badge to your profile.</p>
            </div>
            <Link href="/verify-award?from=coach" className="btn-brand shrink-0 rounded-xl">Verify my award</Link>
          </section>
        )}

        {actionError && (
          <Alert variant="danger">
            <div className="flex items-start justify-between gap-3">
              <span>{actionError}</span>
              <button type="button" onClick={() => setActionError(null)} className="shrink-0 font-semibold underline">
                Dismiss
              </button>
            </div>
          </Alert>
        )}

        {/* Bookings */}
        <section aria-labelledby="bookings-heading" className={CARD}>
          <h2 id="bookings-heading" className="font-hero text-lg font-bold text-ink">Bookings</h2>

          <div role="tablist" aria-label="Booking status" className="mb-6 mt-4 inline-flex flex-wrap gap-1 rounded-2xl bg-lilac p-1">
            {TABS.map(({ key, label }) => {
              const count = bookings.filter((b) => b.status === key).length;
              const isActive = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(key)}
                  className={`min-h-touch whitespace-nowrap rounded-xl px-4 text-sm font-semibold transition-colors ${
                    isActive ? "bg-plum text-white" : "text-ink-soft hover:bg-white hover:text-ink"
                  }`}
                >
                  {label}
                  {count > 0 && (
                    <span className={`ml-2 rounded-full px-2 py-0.5 text-xs ${isActive ? "bg-white/20 text-white" : "bg-white text-ink-soft"}`}>
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {tabBookings.length === 0 ? (
            <EmptyState className="bg-lilac" title={`No ${activeTab} bookings`} description="Bookings appear here as students book sessions with you." />
          ) : (
            <ul className="space-y-4" role="tabpanel">
              {tabBookings.map((booking) => (
                <li key={booking._id}>
                  <BookingCard
                    booking={booking}
                    scheduleValue={scheduleInputs[booking._id] ?? ""}
                    noteValue={noteInputs[booking._id] ?? ""}
                    onScheduleChange={(v) => setScheduleInputs((p) => ({ ...p, [booking._id]: v }))}
                    onNoteChange={(v) => setNoteInputs((p) => ({ ...p, [booking._id]: v }))}
                    onPatch={(body) => patchBooking(booking._id, body)}
                    isLoading={actionLoading === booking._id}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>

        <ReviewsSection
          bookings={bookings}
          onReplied={(id, coachReply) =>
            setData((prev) => (prev ? { ...prev, bookings: prev.bookings.map((b) => (b._id === id ? { ...b, coachReply } : b)) } : prev))
          }
        />

        {/* Profile */}
        <CoachProfileSection
          coach={coach}
          onUpdated={(updated) => setData((prev) => (prev ? { ...prev, coach: updated } : prev))}
        />
      </div>
      </div>
    </div>
  );
}

// ─── Booking Card ─────────────────────────────────────────────────────────────

interface BookingCardProps {
  booking: PortalBooking;
  scheduleValue: string;
  noteValue: string;
  onScheduleChange: (v: string) => void;
  onNoteChange: (v: string) => void;
  onPatch: (body: { status?: string; scheduledAt?: string; coachNote?: string }) => void;
  isLoading: boolean;
}

function BookingCard({
  booking,
  scheduleValue,
  noteValue,
  onScheduleChange,
  onNoteChange,
  onPatch,
  isLoading,
}: BookingCardProps) {
  const opp = booking.opportunityId;
  const student = booking.userId?.fullName ?? "Unknown student";
  const [showBrief, setShowBrief] = useState(false);

  return (
    <article className="rounded-2xl p-5 ring-1 ring-rule-strong sm:p-6">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <p className="font-hero text-lg font-semibold text-ink">{student}</p>
            <span className="rounded-full bg-lilac px-2.5 py-0.5 text-xs font-semibold capitalize text-plum">{booking.sessionType}</span>
          </div>
          {opp && (
            <p className="text-sm text-ink-soft">
              {opp.title}
              <span className="text-slate"> · {opp.country}</span>
            </p>
          )}
        </div>
        <div className="shrink-0 sm:text-right">
          <p className="font-hero text-2xl font-bold text-ink">${booking.coachPayoutUSD}</p>
          <p className="text-sm text-slate">your payout</p>
        </div>
      </div>

      <dl className="mb-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-slate">Booked</dt>
          <dd className="mt-0.5 font-medium text-ink">{new Date(booking.createdAt).toLocaleDateString()}</dd>
        </div>
        {booking.scheduledAt && (
          <div>
            <dt className="text-slate">Scheduled</dt>
            <dd className="mt-0.5 font-medium text-ink">
              {new Date(booking.scheduledAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
            </dd>
          </div>
        )}
        {booking.completedAt && (
          <div>
            <dt className="text-slate">Completed</dt>
            <dd className="mt-0.5 font-medium text-ink">{new Date(booking.completedAt).toLocaleDateString()}</dd>
          </div>
        )}
      </dl>

      {booking.preSession && (
        <div className="mb-4 rounded-xl bg-lilac p-4">
          <p className="mb-1 text-sm font-semibold text-ink">Goal for this session</p>
          <p className="text-sm text-ink-soft">{booking.preSession.goal}</p>
        </div>
      )}

      {booking.userMessage && (
        <div className="mb-4 rounded-xl bg-lilac p-4">
          <p className="mb-1 text-sm font-semibold text-ink">Student&apos;s message</p>
          <p className="text-sm italic text-ink-soft">&ldquo;{booking.userMessage}&rdquo;</p>
        </div>
      )}

      {["requested", "accepted", "completed"].includes(booking.status) && (
        <div className="mb-4">
          <button
            type="button"
            onClick={() => setShowBrief((v) => !v)}
            aria-expanded={showBrief}
            className={PILL}
          >
            {showBrief ? "Hide student brief" : "Read student brief"}
          </button>
          {showBrief && (
            <div className="mt-3">
              <StudentBrief bookingId={booking._id} />
            </div>
          )}
        </div>
      )}

      {/* REQUESTED: accept or decline */}
      {booking.status === "requested" && (
        <div className="flex flex-wrap gap-3 border-t border-rule pt-4">
          <button type="button" onClick={() => onPatch({ status: "accepted" })} disabled={isLoading} aria-busy={isLoading} className="btn-brand">
            {isLoading ? "Processing" : "Accept booking"}
          </button>
          <button type="button" onClick={() => onPatch({ status: "cancelled" })} disabled={isLoading} className={PILL_DANGER}>
            Decline
          </button>
        </div>
      )}

      {/* ACCEPTED: schedule, note, complete, cancel */}
      {booking.status === "accepted" && (
        <div className="space-y-5 border-t border-rule pt-4">
          <div>
            <label htmlFor={`sched-${booking._id}`} className="label">Schedule session</label>
            <div className="flex flex-wrap gap-2">
              <input
                id={`sched-${booking._id}`}
                type="datetime-local"
                value={scheduleValue}
                onChange={(e) => onScheduleChange(e.target.value)}
                className="input min-w-0 flex-1"
              />
              <button
                type="button"
                onClick={() => (scheduleValue ? onPatch({ scheduledAt: new Date(scheduleValue).toISOString() }) : undefined)}
                disabled={isLoading || !scheduleValue}
                aria-busy={isLoading}
                className="btn-brand shrink-0"
              >
                {isLoading ? "Saving" : "Set time"}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor={`note-${booking._id}`} className="label">Note to student</label>
            <textarea
              id={`note-${booking._id}`}
              rows={2}
              value={noteValue}
              onChange={(e) => onNoteChange(e.target.value)}
              placeholder="Add a note the student can see, such as a video call link or preparation tips."
              className="textarea !min-h-0"
            />
            <button type="button" onClick={() => onPatch({ coachNote: noteValue })} disabled={isLoading || !noteValue.trim()} aria-busy={isLoading} className={`${PILL} mt-2`}>
              {isLoading ? "Saving" : "Save note"}
            </button>
          </div>

          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => onPatch({ status: "completed" })} disabled={isLoading} aria-busy={isLoading} className="btn-brand">
              {isLoading ? "Updating" : "Mark as completed"}
            </button>
            <button type="button" onClick={() => onPatch({ status: "cancelled" })} disabled={isLoading} className={PILL_DANGER}>
              Cancel booking
            </button>
          </div>
        </div>
      )}

      {/* COMPLETED: rating and note */}
      {booking.status === "completed" && (
        <div className="space-y-3 border-t border-rule pt-4">
          {booking.rating ? (
            <div className="flex flex-wrap items-center gap-2">
              <StarRating rating={booking.rating} />
              <span className="text-sm text-slate">{booking.rating} out of 5</span>
              {booking.ratingComment && <span className="text-sm italic text-ink-soft">&ldquo;{booking.ratingComment}&rdquo;</span>}
            </div>
          ) : (
            <p className="text-sm text-slate">Not yet rated by the student.</p>
          )}
          {booking.coachNote && (
            <div>
              <p className="text-sm font-semibold text-ink">Your note</p>
              <p className="text-sm text-ink-soft">{booking.coachNote}</p>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

// ─── Profile section ──────────────────────────────────────────────────────────

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

function CoachProfileSection({
  coach,
  onUpdated,
}: {
  coach: PortalData["coach"];
  onUpdated: (updated: PortalData["coach"]) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Edit form state, initialised from current coach data
  const [name, setName] = useState(coach.name);
  const [bio, setBio] = useState(coach.bio);
  const [photoUrl, setPhotoUrl] = useState(coach.photoUrl ?? "");
  const [sessionFee, setSessionFee] = useState(String(coach.sessionFeeUSD));
  const [linkedIn, setLinkedIn] = useState(coach.linkedIn ?? "");
  const [selectedIds, setSelectedIds] = useState<string[]>(
    coach.scholarships.map((s) => String(s.opportunityId))
  );
  const [oppSearch, setOppSearch] = useState("");
  const [allOpps, setAllOpps] = useState<Opportunity[]>([]);
  const [oppsLoading, setOppsLoading] = useState(false);

  // Load all scholarships when edit mode opens
  useEffect(() => {
    if (!editing || allOpps.length > 0) return;
    setOppsLoading(true);
    api.get<{ opportunities?: Opportunity[] }>("/opportunities?sort=alpha&limit=500")
      .then((d) => setAllOpps(d.opportunities ?? []))
      .catch(() => {})
      .finally(() => setOppsLoading(false));
  }, [editing, allOpps.length]);

  function openEdit() {
    // Reset to current saved values each time edit mode opens
    setName(coach.name);
    setBio(coach.bio);
    setPhotoUrl(coach.photoUrl ?? "");
    setSessionFee(String(coach.sessionFeeUSD));
    setLinkedIn(coach.linkedIn ?? "");
    setSelectedIds(coach.scholarships.map((s) => String(s.opportunityId)));
    setOppSearch("");
    setSaveError(null);
    setEditing(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    try {
      const { coach: updated } = await api.patch<{ coach: PortalData["coach"] }>("/coaches/portal/me", {
        name: name.trim(),
        bio: bio.trim(),
        photoUrl: photoUrl || null,
        sessionFeeUSD: Number(sessionFee) || 0,
        linkedIn: linkedIn.trim() || null,
        opportunityIds: selectedIds.length ? selectedIds : undefined,
      });
      onUpdated(updated);
      setEditing(false);
    } catch (err) {
      setSaveError(err instanceof ApiError ? err.message : "Save failed. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const q = oppSearch.toLowerCase();
  const filteredOpps = allOpps.filter(
    (o) =>
      !q ||
      o.title.toLowerCase().includes(q) ||
      (o.provider ?? "").toLowerCase().includes(q) ||
      (o.country ?? "").toLowerCase().includes(q)
  );

  // ── View mode ──
  if (!editing) {
    return (
      <section className={CARD} aria-labelledby="profile-heading">
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 id="profile-heading" className="font-hero text-lg font-bold text-ink">Your public profile</h2>
          <button type="button" onClick={openEdit} className={PILL}>
            Edit profile
          </button>
        </div>

        <div className="mb-5">
          <p className="mb-1.5 text-sm font-semibold text-ink">Bio</p>
          <p className="max-w-prose text-sm leading-relaxed text-ink-soft">{coach.bio}</p>
        </div>

        <dl className="mb-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
          <div>
            <dt className="text-sm text-slate">Credential</dt>
            <dd className="mt-0.5 text-sm font-medium text-ink">{coach.credential === "alumni" ? "Scholarship alumnus" : "Panel member"}</dd>
          </div>
          {coach.credentialYear && (
            <div>
              <dt className="text-sm text-slate">Year</dt>
              <dd className="mt-0.5 text-sm font-medium text-ink">{coach.credentialYear}</dd>
            </div>
          )}
          <div>
            <dt className="text-sm text-slate">Session fee</dt>
            <dd className="mt-0.5 text-sm font-medium text-ink">${coach.sessionFeeUSD} USD</dd>
          </div>
          <div>
            <dt className="text-sm text-slate">Platform fee</dt>
            <dd className="mt-0.5 text-sm font-medium text-ink">{coach.platformFeePercent}%</dd>
          </div>
          <div>
            <dt className="text-sm text-slate">Total sessions</dt>
            <dd className="mt-0.5 text-sm font-medium text-ink">{coach.totalSessions}</dd>
          </div>
          {coach.averageRating && (
            <div>
              <dt className="text-sm text-slate">Average rating</dt>
              <dd className="mt-0.5 flex items-center gap-2">
                <StarRating rating={Math.round(coach.averageRating)} />
                <span className="text-sm text-slate">{coach.averageRating.toFixed(1)}</span>
              </dd>
            </div>
          )}
        </dl>

        {coach.scholarships.length > 0 && (
          <div className="mb-5">
            <p className="mb-2 text-sm font-semibold text-ink">Scholarships you coach for</p>
            <ul className="flex flex-wrap gap-2">
              {coach.scholarships.map((s) => (
                <li key={s.opportunityId}>
                  <Link
                    href={opportunityPath({ _id: String(s.opportunityId), title: s.opportunityTitle })}
                    className="inline-flex min-h-touch items-center rounded-full bg-lilac px-4 text-sm font-semibold text-plum transition-colors hover:bg-plum hover:text-white"
                  >
                    {s.opportunityTitle}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        {coach.linkedIn && (
          <div>
            <p className="text-sm font-semibold text-ink">LinkedIn</p>
            <a href={coach.linkedIn} target="_blank" rel="noopener noreferrer" className="break-all text-sm text-plum underline-offset-2 hover:underline">
              {coach.linkedIn}
            </a>
          </div>
        )}
      </section>
    );
  }

  // ── Edit mode ──
  return (
    <section className={CARD} aria-labelledby="edit-heading">
      <div className="mb-5 flex items-center justify-between">
        <h2 id="edit-heading" className="font-hero text-lg font-bold text-ink">Edit profile</h2>
        <button type="button" onClick={() => setEditing(false)} className={PILL}>
          Cancel
        </button>
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        <div>
          <label htmlFor="ce-name" className="label">Display name</label>
          <input id="ce-name" required value={name} onChange={(e) => setName(e.target.value)} className="input" placeholder="Your name as shown to students" />
        </div>

        <fieldset>
          <legend className="label">Profile photo</legend>
          <div className="mt-2">
            <PhotoUpload currentUrl={photoUrl || undefined} onChange={(url) => setPhotoUrl(url)} size={80} />
          </div>
        </fieldset>

        <div>
          <label htmlFor="ce-bio" className="label">
            Bio <span className="font-normal text-slate">(at least 50 characters)</span>
          </label>
          <textarea id="ce-bio" required minLength={50} maxLength={1000} rows={4} value={bio} onChange={(e) => setBio(e.target.value)} className="textarea" />
          <p className="help text-right">{bio.length}/1000</p>
        </div>

        <div>
          <label htmlFor="ce-fee" className="label">Session fee (USD)</label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate" aria-hidden="true">$</span>
            <input id="ce-fee" type="number" inputMode="decimal" required min={0} value={sessionFee} onChange={(e) => setSessionFee(e.target.value)} className="input pl-8" placeholder="150" />
          </div>
          <p className="help">Students pay this amount. ScolarNav keeps {coach.platformFeePercent}% of it{Number(sessionFee) > 0 ? `, so you receive ${(Number(sessionFee) * (1 - coach.platformFeePercent / 100)).toLocaleString("en-US", { maximumFractionDigits: 2 })} per session` : ""}.</p>
        </div>

        <div>
          <label htmlFor="ce-li" className="label">LinkedIn URL</label>
          <input id="ce-li" type="url" inputMode="url" value={linkedIn} onChange={(e) => setLinkedIn(e.target.value)} className="input" placeholder="https://linkedin.com/in/" />
        </div>

        <fieldset>
          <legend className="label">
            Scholarships you coach for <span className="font-normal text-slate">({selectedIds.length} selected)</span>
          </legend>
          <label htmlFor="ce-search" className="sr-only">Search scholarships</label>
          <div className="relative mt-2 mb-2">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate" aria-hidden="true" />
            <input id="ce-search" value={oppSearch} onChange={(e) => setOppSearch(e.target.value)} className="input pl-10" placeholder="Search scholarships" />
          </div>
          <div className="max-h-60 divide-y divide-rule overflow-y-auto rounded-xl ring-1 ring-inset ring-control">
            {oppsLoading && (
              <div className="space-y-3 p-4" role="status" aria-label="Loading scholarships">
                {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-5 w-full" />)}
              </div>
            )}
            {!oppsLoading && filteredOpps.length === 0 && <p className="px-4 py-3 text-sm text-slate">No scholarships found.</p>}
            {!oppsLoading &&
              filteredOpps.map((o) => {
                const checked = selectedIds.includes(o._id);
                return (
                  <label key={o._id} className={`flex min-h-touch cursor-pointer items-center gap-3 px-4 py-3 transition-colors ${checked ? "bg-lilac" : "hover:bg-lilac/60"}`}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => setSelectedIds((prev) => (checked ? prev.filter((id) => id !== o._id) : [...prev, o._id]))}
                      className="h-5 w-5 shrink-0 accent-plum"
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-ink">{o.title}</span>
                      <span className="block truncate text-sm text-slate">{o.provider} · {o.country}</span>
                    </span>
                  </label>
                );
              })}
          </div>
        </fieldset>

        {saveError && <Alert variant="danger">{saveError}</Alert>}

        <div className="flex flex-wrap gap-3 pt-2">
          <button type="submit" disabled={saving} aria-busy={saving} className="btn-brand">
            {saving ? "Saving" : "Save changes"}
          </button>
          <button type="button" onClick={() => setEditing(false)} className={PILL}>
            Cancel
          </button>
        </div>
      </form>
    </section>
  );
}

// ─── Reviews ──────────────────────────────────────────────────────────────────

function ReviewsSection({
  bookings,
  onReplied,
}: {
  bookings: PortalBooking[];
  onReplied: (bookingId: string, reply: { text: string; at: string } | undefined) => void;
}) {
  const rated = bookings
    .filter((b) => b.rating)
    .sort((a, b) => +new Date(b.ratedAt ?? b.completedAt ?? b.createdAt) - +new Date(a.ratedAt ?? a.completedAt ?? a.createdAt));
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function save(id: string, text: string) {
    setSaving(true);
    setErr(null);
    try {
      const { coachReply } = await api.put<{ coachReply: { text: string; at: string } | null }>(`/coaches/portal/reviews/${id}/reply`, { text });
      onReplied(id, coachReply ?? undefined);
      setEditing(null);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "We couldn't save your reply. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="reviews-heading" className={CARD}>
      <h2 id="reviews-heading" className="font-hero text-lg font-bold text-ink">Reviews</h2>
      <p className="mt-1 text-sm text-slate">You can post one public reply to each review. Keep it short and polite: students read these when choosing a coach.</p>
      {rated.length === 0 ? (
        <EmptyState className="mt-4 bg-lilac" title="No reviews yet" description="Students can rate a session after you mark it completed." />
      ) : (
        <ul className="mt-5 divide-y divide-rule">
          {rated.map((b) => {
            const publicText = b.reviewPublic && b.ratingComment?.trim();
            return (
              <li key={b._id} className="py-5 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <StarRating rating={b.rating ?? 0} />
                  <span className="text-sm text-slate">
                    {b.userId?.fullName?.split(" ")[0] ?? "A student"}
                    {b.opportunityId?.title ? ` · ${b.opportunityId.title}` : ""}
                  </span>
                </div>
                {b.ratingComment?.trim() ? (
                  <p className="mt-2 whitespace-pre-line break-words text-base text-ink">{b.ratingComment}</p>
                ) : (
                  <p className="mt-2 text-sm text-slate">Star rating only.</p>
                )}
                {b.ratingComment?.trim() && !b.reviewPublic && (
                  <p className="mt-1 text-sm text-slate">Private note to you, written before reviews were public. Students don&apos;t see it.</p>
                )}
                {b.reviewHidden && <p className="mt-1 text-sm text-warn">Hidden by ScolarNav after a report. It does not count towards your rating.</p>}

                {publicText && !b.reviewHidden && (
                  editing === b._id ? (
                    <div className="mt-3">
                      <label htmlFor={`reply-${b._id}`} className="label">Your public reply</label>
                      <textarea
                        id={`reply-${b._id}`}
                        rows={3}
                        maxLength={600}
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        className="textarea"
                      />
                      <p className="help flex justify-end">{draft.length}/600</p>
                      {err && <p className="field-error">{err}</p>}
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button type="button" onClick={() => save(b._id, draft.trim())} disabled={saving || draft.trim().length < 2} aria-busy={saving} className="btn-brand btn-sm rounded-xl">
                          {saving ? "Saving" : "Post reply"}
                        </button>
                        <button type="button" onClick={() => setEditing(null)} className={PILL}>Cancel</button>
                      </div>
                    </div>
                  ) : b.coachReply?.text ? (
                    <div className="mt-3 rounded-2xl bg-lilac p-4">
                      <p className="text-sm font-semibold text-plum">Your reply</p>
                      <p className="mt-1 whitespace-pre-line break-words text-sm text-ink-soft">{b.coachReply.text}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button type="button" onClick={() => { setEditing(b._id); setDraft(b.coachReply!.text); setErr(null); }} className="min-h-touch text-sm font-semibold text-plum underline-offset-2 hover:underline">Edit</button>
                        <button
                          type="button"
                          onClick={() => { if (window.confirm("Remove your public reply to this review?")) save(b._id, ""); }}
                          className="min-h-touch text-sm font-semibold text-danger underline-offset-2 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button type="button" onClick={() => { setEditing(b._id); setDraft(""); setErr(null); }} className={`${PILL} mt-3`}>
                      Reply publicly
                    </button>
                  )
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

// ─── The scholarship they won ─────────────────────────────────────────────────

interface WonScholarship {
  opportunityId?: string;
  scholarshipTitle: string;
  awardYear: number;
  verifiedAt: string;
  inCatalogue: boolean;
  provider?: string;
  country?: string;
  degreeLevel?: string;
  fundingCoverage?: string;
  applicationOpens?: string;
  deadline?: string;
  officialUrl?: string;
  upcomingDates: { label: string; date: string; endDate?: string }[];
  studentsSaved: number;
  studentsPreparing: number;
}

const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** Where the current cycle is, in plain words. */
function windowStatus(s: WonScholarship): string | null {
  const now = Date.now();
  const opens = s.applicationOpens ? new Date(s.applicationOpens).getTime() : null;
  const closes = s.deadline ? new Date(s.deadline).getTime() : null;
  if (opens && opens > now) return `Applications open ${shortDate(s.applicationOpens!)}${closes ? ` and close ${shortDate(s.deadline!)}` : ""}`;
  if (closes && closes > now) return `Applications are open now and close ${shortDate(s.deadline!)}`;
  if (closes) return `The last round closed ${shortDate(s.deadline!)}. The next dates aren't published yet`;
  return null;
}

function WonScholarshipsSection({ items }: { items: WonScholarship[] }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby="won-heading" className="space-y-4">
      <h2 id="won-heading" className="font-hero text-lg font-bold text-ink">{items.length === 1 ? "The scholarship you won" : "The scholarships you won"}</h2>
      {items.map((s) => {
        const status = windowStatus(s);
        const facts = [
          s.provider && { label: "Awarded by", value: s.provider },
          s.country && { label: "Study in", value: s.country },
          s.degreeLevel && { label: "Level", value: s.degreeLevel.charAt(0).toUpperCase() + s.degreeLevel.slice(1).replace(/_/g, " ") },
          s.fundingCoverage && { label: "Covers", value: s.fundingCoverage },
        ].filter(Boolean) as { label: string; value: string }[];
        return (
          <article key={`${s.scholarshipTitle}-${s.awardYear}`} className="overflow-hidden rounded-3xl bg-white">
            <div className="bg-plum p-6 text-white sm:p-8">
              <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                <BadgeCheck size={16} className="text-brand" aria-hidden="true" />
                Verified winner · {s.awardYear}
              </p>
              <h3 className="mt-2 break-words font-hero text-2xl font-bold leading-tight sm:text-3xl">{s.scholarshipTitle}</h3>
              {status && <p className="mt-3 text-sm text-white/85">{status}.</p>}
            </div>
            <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-3">
              <div className="lg:col-span-2">
                {facts.length > 0 && (
                  <dl className="grid gap-4 sm:grid-cols-2">
                    {facts.map((f) => (
                      <div key={f.label} className="min-w-0">
                        <dt className="text-sm text-slate">{f.label}</dt>
                        <dd className="mt-0.5 break-words font-semibold text-ink">{f.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {s.upcomingDates.length > 0 && (
                  <div className="mt-6">
                    <p className="text-sm font-semibold text-ink">Coming up</p>
                    <ul className="mt-2 divide-y divide-rule">
                      {s.upcomingDates.map((k) => (
                        <li key={`${k.label}-${k.date}`} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2 text-sm">
                          <span className="min-w-0 text-ink-soft">{k.label}</span>
                          <span className="shrink-0 tabular-nums text-ink">{shortDate(k.date)}{k.endDate ? ` to ${shortDate(k.endDate)}` : ""}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {!s.inCatalogue && (
                  <p className="text-sm text-slate">This scholarship isn&apos;t in our catalogue yet, so students can&apos;t book you for it directly. Add the catalogue scholarships you can help with in your profile below.</p>
                )}
              </div>
              <div className="rounded-2xl bg-lilac p-5">
                <p className="text-sm text-ink-soft">Students on ScolarNav</p>
                <p className="mt-1 font-hero text-4xl font-bold tabular-nums text-ink">{s.studentsSaved}</p>
                <p className="text-sm text-ink-soft">
                  saved it{s.studentsPreparing ? `, ${s.studentsPreparing} preparing or submitted` : ""}
                </p>
                <div className="mt-4 flex flex-col gap-2">
                  {s.opportunityId && (
                    <Link href={opportunityPath({ _id: s.opportunityId, title: s.scholarshipTitle })} className="btn-brand btn-sm rounded-xl">
                      See what students see
                    </Link>
                  )}
                  {s.officialUrl && (
                    <a href={s.officialUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-touch items-center gap-1 text-sm font-semibold text-plum underline-offset-2 hover:underline">
                      Official website <ExternalLink size={14} aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </section>
  );
}
