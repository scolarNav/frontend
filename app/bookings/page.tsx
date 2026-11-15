"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CoachingBooking, HumanCoach } from "@/lib/types";
import { Star, Video } from "lucide-react";
import { SkeletonPage } from "@/components/ui/Skeleton";
import { Alert } from "@/components/ui/States";
import { opportunityPath } from "@/lib/paths";
import PreSessionPanel from "@/components/PreSessionPanel";

type PopulatedBooking = Omit<CoachingBooking, "coachId" | "opportunityId"> & {
  coachId: HumanCoach | null;
  opportunityId?: { _id: string; title: string; country: string };
};

type Status = CoachingBooking["status"];

const STATUS: Record<Status, { label: string; dot: string }> = {
  pending_payment: { label: "Pending payment", dot: "bg-warn" },
  requested: { label: "Awaiting confirmation", dot: "bg-info" },
  accepted: { label: "Confirmed", dot: "bg-ok" },
  completed: { label: "Completed", dot: "bg-ok" },
  cancelled: { label: "Cancelled", dot: "bg-danger" },
};

/** What happens next, in plain words, for each stage. */
const NEXT_STEP: Partial<Record<Status, string>> = {
  pending_payment: "We are waiting for your payment to be confirmed. This usually takes a few minutes.",
  requested: "Your coach will confirm the session and set a time. We will email you as soon as they do.",
  accepted: "Your session is confirmed. We will email you a reminder 24 hours and 1 hour before it starts.",
};

const UPCOMING: Status[] = ["pending_payment", "requested", "accepted"];

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

const SIDE_CARD = "rounded-3xl bg-[#E9E0EC] p-6";
const SIDE_TITLE = "font-hero text-lg font-bold leading-snug text-ink";
const OUTLINE_BTN =
  "inline-flex min-h-touch items-center justify-center rounded-xl bg-white/50 px-5 font-button text-sm text-ink ring-1 ring-inset ring-ink transition-colors hover:bg-white";

function Stars({ value, size = 22 }: { value: number; size?: number }) {
  return (
    <span className="flex gap-1" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((s) => (
        <Star key={s} size={size} aria-hidden="true" className={value >= s ? "fill-brand text-brand" : "fill-rule text-rule"} />
      ))}
    </span>
  );
}

export default function BookingsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [bookings, setBookings] = useState<PopulatedBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  /** Which booking has its pre-session answers open below the ticket, and how. */
  const [answersOpen, setAnswersOpen] = useState<{ id: string; mode: "edit" | "view" } | null>(null);

  const [rating, setRating] = useState<Record<string, { score: number; comment: string }>>({});
  const [ratingLoading, setRatingLoading] = useState<string | null>(null);
  const [rated, setRated] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!authLoading && !user) router.push("/login");
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!user) return;
    api
      .get<{ bookings: PopulatedBooking[] }>("/coaches/bookings/mine")
      .then(({ bookings: list }) => {
        setBookings(list);
        setRated(new Set(list.filter((b) => b.rating).map((b) => b._id)));
        // Open on Past when there is nothing ahead, so people land on something.
        if (list.length > 0 && !list.some((b) => UPCOMING.includes(b.status))) setTab("past");
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : "Failed to load bookings."))
      .finally(() => setLoading(false));
  }, [user]);

  async function handleRate(bookingId: string) {
    const r = rating[bookingId];
    if (!r || !r.score) return;
    setRatingLoading(bookingId);
    try {
      await api.patch(`/coaches/bookings/${bookingId}/rate`, { rating: r.score, ratingComment: r.comment, public: true });
      setRated((prev) => new Set([...prev, bookingId]));
      setBookings((list) => list.map((b) => (b._id === bookingId ? { ...b, rating: r.score, ratingComment: r.comment } : b)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to submit rating.");
    } finally {
      setRatingLoading(null);
    }
  }

  if (authLoading || loading) return <SkeletonPage variant="list" />;
  if (!user) return null;

  const upcoming = bookings.filter((b) => UPCOMING.includes(b.status));
  const past = bookings.filter((b) => !UPCOMING.includes(b.status));
  const shown = tab === "upcoming" ? upcoming : past;

  return (
    <div className="light-fields min-h-screen bg-lilac px-4 py-10 sm:px-8 sm:py-16">
      <div className="mx-auto max-w-6xl">
        <header className="font-hero">
          <p className="text-base text-ink-soft">Human coaching</p>
          <h1 className="mt-1 text-4xl font-bold leading-none tracking-tight text-ink sm:text-6xl lg:text-7xl">My coaching sessions</h1>
        </header>

        {error && <Alert variant="danger" className="mt-6">{error}</Alert>}

        {bookings.length === 0 ? (
          <section className="mt-10 flex flex-col items-center rounded-3xl bg-white px-6 py-14 text-center">
            <span aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-2xl bg-lilac text-plum">
              <Video size={26} />
            </span>
            <h2 className="mt-5 font-hero text-2xl font-bold text-ink">No coaching sessions yet</h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
              Book a session with someone who won the scholarship you want, or who sat on its selection panel.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/coaches" className="btn-brand rounded-xl px-6">Find a coach</Link>
              <Link href="/discover" className={OUTLINE_BTN}>Browse scholarships</Link>
            </div>
          </section>
        ) : (
          <>
            <div role="tablist" aria-label="Sessions" className="mt-10 inline-flex gap-1 rounded-full bg-white p-1 shadow-raised">
              {([
                { key: "upcoming", label: "Upcoming", n: upcoming.length },
                { key: "past", label: "Past", n: past.length },
              ] as const).map((t) => {
                const selected = tab === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setTab(t.key)}
                    className={`inline-flex min-h-touch items-center gap-2 rounded-full px-5 font-hero text-sm font-semibold transition-colors ${
                      selected ? "bg-plum text-white" : "text-ink-soft hover:text-ink"
                    }`}
                  >
                    {t.label}
                    <span className={`rounded-full px-2 py-0.5 text-xs ${selected ? "bg-white/20 text-white" : "bg-lilac text-plum"}`}>{t.n}</span>
                  </button>
                );
              })}
            </div>

            {shown.length === 0 ? (
              <p className="mt-8 rounded-3xl bg-white px-6 py-8 text-center text-sm text-ink-soft">
                {tab === "upcoming" ? (
                  <>Nothing coming up. <Link href="/coaches" className="font-semibold text-plum hover:underline">Book another session</Link></>
                ) : (
                  "Completed and cancelled sessions will show here."
                )}
              </p>
            ) : (
              <ul className="mt-8 space-y-10">
                {shown.map((booking) => {
                  const coach = booking.coachId;
                  const coachName = coach?.name ?? "Coach no longer available";
                  const opp = booking.opportunityId;
                  const status = STATUS[booking.status] ?? { label: booking.status, dot: "bg-control" };
                  const ratingEntry = rating[booking._id] ?? { score: 0, comment: "" };
                  const alreadyRated = rated.has(booking._id) || !!booking.rating;
                  const shownRating = booking.rating ?? (alreadyRated ? ratingEntry.score : 0);
                  const editable = booking.status !== "completed" && booking.status !== "cancelled";
                  const open = answersOpen?.id === booking._id ? answersOpen : null;
                  const next = NEXT_STEP[booking.status];

                  // Side cards that fit this session's state, in order of importance.
                  const cards: React.ReactNode[] = [];
                  if (booking.status === "completed" && !alreadyRated) {
                    cards.push(
                      <div key="rate" className={SIDE_CARD}>
                        <h3 className={SIDE_TITLE}>How was your session?</h3>
                        <p className="mt-2 text-sm text-ink-soft">
                          Your rating and comment appear on {booking.coachId?.name?.split(" ")[0] ?? "your coach"}&apos;s profile with your first name, country and scholarship. They help other students choose.
                        </p>
                        <div className="mt-4 flex gap-1" role="radiogroup" aria-label="Rating out of 5">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <button
                              key={s}
                              type="button"
                              role="radio"
                              aria-checked={ratingEntry.score === s}
                              aria-label={`${s} star${s > 1 ? "s" : ""}`}
                              onClick={() => setRating((r) => ({ ...r, [booking._id]: { ...ratingEntry, score: s } }))}
                              className="flex h-10 w-10 items-center justify-center rounded-lg transition-colors hover:bg-white/60"
                            >
                              <Star size={24} aria-hidden="true" className={ratingEntry.score >= s ? "fill-brand text-brand" : "fill-white text-rule-strong"} />
                            </button>
                          ))}
                        </div>
                        <label htmlFor={`rate-${booking._id}`} className="sr-only">Your review</label>
                        <textarea
                          id={`rate-${booking._id}`}
                          rows={2}
                          placeholder="What helped, and what could be better? (optional)"
                          value={ratingEntry.comment}
                          onChange={(e) => setRating((r) => ({ ...r, [booking._id]: { ...ratingEntry, comment: e.target.value } }))}
                          className="textarea mt-3 !min-h-0 rounded-xl"
                        />
                        <button
                          type="button"
                          onClick={() => handleRate(booking._id)}
                          disabled={!ratingEntry.score || ratingLoading === booking._id}
                          aria-busy={ratingLoading === booking._id}
                          className="btn-brand mt-3 rounded-xl"
                        >
                          {ratingLoading === booking._id ? "Posting" : "Post review"}
                        </button>
                      </div>
                    );
                  }
                  if (editable && !booking.preSession) {
                    cards.push(
                      <div key="answers" className={SIDE_CARD}>
                        <h3 className={SIDE_TITLE}>Add your pre-session answers</h3>
                        <p className="mt-2 text-sm leading-relaxed text-ink-soft">Share your goal and questions so your coach arrives prepared and you get more from the hour.</p>
                        <button type="button" onClick={() => setAnswersOpen({ id: booking._id, mode: "edit" })} className="btn-brand mt-5 rounded-xl">
                          Add answers
                        </button>
                      </div>
                    );
                  } else if (booking.preSession) {
                    cards.push(
                      <div key="answers" className={SIDE_CARD}>
                        <h3 className={SIDE_TITLE}>Your answers for the coach</h3>
                        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-soft">{booking.preSession.goal}</p>
                        <button
                          type="button"
                          onClick={() => setAnswersOpen(open ? null : { id: booking._id, mode: editable ? "edit" : "view" })}
                          className={`${OUTLINE_BTN} mt-5`}
                        >
                          {open ? "Close" : editable ? "View or edit" : "View answers"}
                        </button>
                      </div>
                    );
                  }
                  if (!coach) {
                    cards.push(
                      <div key="coach" className={SIDE_CARD}>
                        <h3 className={SIDE_TITLE}>Your coach is no longer available</h3>
                        <p className="mt-2 text-sm leading-relaxed text-ink-soft">Find another coach for the same scholarship and keep your momentum.</p>
                        <Link href="/coaches" className={`${OUTLINE_BTN} mt-5`}>Find a new coach</Link>
                      </div>
                    );
                  } else if (booking.status === "cancelled") {
                    cards.push(
                      <div key="cancelled" className={SIDE_CARD}>
                        <h3 className={SIDE_TITLE}>Book another session</h3>
                        <p className="mt-2 text-sm leading-relaxed text-ink-soft">This session was cancelled. You can book {coach.name} again or choose another coach.</p>
                        <Link href={`/coaches/${coach._id}`} className={`${OUTLINE_BTN} mt-5`}>See {coach.name.split(" ")[0]}&apos;s profile</Link>
                      </div>
                    );
                  }
                  if (next) {
                    cards.push(
                      <div key="next" className={SIDE_CARD}>
                        <h3 className={SIDE_TITLE}>What happens next</h3>
                        <p className="mt-2 text-sm leading-relaxed text-ink-soft" role="status">{next}</p>
                      </div>
                    );
                  }

                  const steps = [
                    { label: "Booked", value: day(booking.createdAt), done: true, dot: "bg-brand" },
                    {
                      label: "Scheduled",
                      value: booking.scheduledAt ? day(booking.scheduledAt) : booking.status === "cancelled" ? "—" : "Not yet",
                      sub: booking.scheduledAt ? time(booking.scheduledAt) : undefined,
                      done: !!booking.scheduledAt,
                      dot: "bg-brand",
                    },
                    { label: "Status", value: status.label, done: true, dot: status.dot },
                  ];

                  return (
                    <li key={booking._id} className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
                      {/* The ticket */}
                      <article aria-label={`Session with ${coachName}`} className="relative overflow-hidden rounded-3xl bg-white">
                        <div className="px-6 pb-4 pt-6 sm:px-9 sm:pt-8">
                          <div className="flex items-center gap-4 sm:gap-5">
                            {coach?.photoUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={coach.photoUrl} alt="" width={72} height={72} loading="lazy" className="h-16 w-16 shrink-0 rounded-full object-cover sm:h-[4.5rem] sm:w-[4.5rem]" />
                            ) : (
                              <span aria-hidden="true" className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-full font-hero text-2xl font-bold text-white sm:h-[4.5rem] sm:w-[4.5rem] ${coach ? "bg-plum" : "bg-slate"}`}>
                                {coach ? coachName[0] : ""}
                              </span>
                            )}
                            <div className="min-w-0">
                              {coach ? (
                                <Link href={`/coaches/${coach._id}`} className="font-hero text-lg font-bold text-ink hover:text-plum hover:underline sm:text-xl">{coachName}</Link>
                              ) : (
                                <p className="font-hero text-lg font-bold text-ink sm:text-xl">{coachName}</p>
                              )}
                              {opp && (
                                <p className="mt-0.5 text-sm text-slate sm:text-base">
                                  Scholarship:{" "}
                                  <Link href={opportunityPath(opp)} className="hover:text-plum hover:underline">{opp.title}</Link>
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Booked → Scheduled → Status */}
                          <ol aria-label="Session timeline" className="mt-8 grid grid-cols-3">
                            {steps.map((s, i) => (
                              <li key={s.label} className="relative flex flex-col items-center text-center">
                                {i < steps.length - 1 && (
                                  <span aria-hidden="true" className="absolute left-[calc(50%+1.25rem)] right-[calc(-50%+1.25rem)] top-[0.6rem] h-px bg-ink/70" />
                                )}
                                <span aria-hidden="true" className={`h-5 w-5 rounded-full ${s.done ? s.dot : "bg-white ring-2 ring-inset ring-rule-strong"}`} />
                                <span className="mt-3 text-xs text-slate sm:text-sm">{s.label}</span>
                                <span className={`text-sm font-bold sm:text-base ${s.value === "Not yet" || s.value === "—" ? "text-slate" : "text-ink"}`}>{s.value}</span>
                                {s.sub && <span className="text-xs text-slate">{s.sub}</span>}
                              </li>
                            ))}
                          </ol>
                        </div>

                        {/* Tear line with notches */}
                        <div aria-hidden="true" className="relative my-4 h-12">
                          <span className="absolute -left-6 top-0 h-12 w-12 rounded-full bg-lilac" />
                          <span className="absolute -right-6 top-0 h-12 w-12 rounded-full bg-lilac" />
                          <span className="absolute left-9 right-9 top-1/2 border-t-[3px] border-dotted border-rule-strong" />
                        </div>

                        <dl className="grid grid-cols-3 gap-4 px-6 pb-8 sm:px-12">
                          <div>
                            <dt className="text-xs text-slate sm:text-sm">Session type</dt>
                            <dd className="mt-1 font-hero text-base font-bold text-ink sm:text-lg">{booking.sessionType === "review" ? "Document review" : "Coaching"}</dd>
                          </div>
                          <div>
                            <dt className="text-xs text-slate sm:text-sm">Amount paid</dt>
                            <dd className="mt-1 font-hero text-base font-bold text-ink sm:text-lg">${booking.totalAmountUSD}</dd>
                          </div>
                          <div>
                            <dt className="text-xs text-slate sm:text-sm">Your rating</dt>
                            <dd className="mt-1.5">
                              {shownRating ? (
                                <Stars value={shownRating} />
                              ) : (
                                <span className="text-sm text-slate">{booking.status === "completed" ? "Not rated yet" : booking.status === "cancelled" ? "—" : "After the session"}</span>
                              )}
                            </dd>
                          </div>
                        </dl>
                        {(booking.userMessage || booking.ratingComment) && (
                          <div className="space-y-3 px-6 pb-8 sm:px-12">
                            {booking.userMessage && (
                              <p className="border-l-4 border-brand pl-3 text-sm italic leading-relaxed text-ink-soft">
                                <span className="not-italic text-slate">Your message: </span>&ldquo;{booking.userMessage}&rdquo;
                              </p>
                            )}
                            {booking.ratingComment && (
                              <p className="border-l-4 border-plum pl-3 text-sm italic leading-relaxed text-ink-soft">
                                <span className="not-italic text-slate">Your review: </span>&ldquo;{booking.ratingComment}&rdquo;
                              </p>
                            )}
                          </div>
                        )}
                      </article>

                      {/* Actions for this session */}
                      {cards.length > 0 && <div className="space-y-5">{cards}</div>}

                      {open && (
                        <div className="rounded-3xl bg-white px-6 pb-6 pt-1 sm:px-9 lg:col-span-2">
                          <PreSessionPanel
                            key={`${booking._id}-${open.mode}`}
                            bookingId={booking._id}
                            preSession={booking.preSession}
                            editable={editable}
                            defaultEditing={open.mode === "edit" && !booking.preSession}
                            defaultOpen
                            onClose={() => setAnswersOpen(null)}
                            onSaved={(ps) => setBookings((list) => list.map((b) => (b._id === booking._id ? { ...b, preSession: ps } : b)))}
                          />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}
