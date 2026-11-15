import Link from "next/link";
import { BadgeCheck, Star } from "lucide-react";
import type { HumanCoach } from "@/lib/types";

/**
 * Shared pieces for showing a coach: the credential badge, the rating line and the directory card.
 * "Verified" is shown only when ScolarNav has checked the proof (an award email or letter, or an admin
 * invitation for panel members). Otherwise the coach's credential is shown as plain text.
 */

export function credentialLabel(coach: Pick<HumanCoach, "credential">) {
  return coach.credential === "alumni" ? "Scholarship winner" : "Selection panel member";
}

export function CredentialBadge({ coach, onDark = false }: { coach: HumanCoach; onDark?: boolean }) {
  const award = coach.verifiedAwards?.[0];
  const verified = coach.credentialVerified || !!award;
  const text = award
    ? `Verified winner · ${award.scholarshipTitle} ${award.awardYear}`
    : coach.credential === "panel_member" && verified
      ? "Panel member · confirmed by ScolarNav"
      : `${credentialLabel(coach)}${coach.credentialYear ? ` · ${coach.credentialYear}` : ""}`;
  if (!verified) {
    return <span className={`text-sm ${onDark ? "text-white/80" : "text-slate"}`}>{text}</span>;
  }
  return (
    <span
      className={`inline-flex max-w-full items-start gap-1.5 text-sm font-semibold ${onDark ? "text-white" : "text-ok"}`}
      title="ScolarNav checked this coach's proof before their profile went live."
    >
      <BadgeCheck size={16} aria-hidden="true" className={`mt-0.5 shrink-0 ${onDark ? "text-brand" : ""}`} />
      <span className="min-w-0">{text}</span>
    </span>
  );
}

export function StarRow({ value, size = 14, onDark = false }: { value: number; size?: number; onDark?: boolean }) {
  return (
    <span className="flex gap-0.5" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((s) => (
        <Star
          key={s}
          size={size}
          className={s <= Math.round(value) ? "fill-brand text-brand" : onDark ? "text-white/40" : "text-rule-strong"}
        />
      ))}
    </span>
  );
}

/** "4.8 (12 reviews)", or "New coach" until there are 3 reviews, so one review can't define anyone. */
export function RatingLine({ coach, onDark = false }: { coach: HumanCoach; onDark?: boolean }) {
  const count = coach.ratingCount ?? 0;
  const muted = onDark ? "text-white/80" : "text-slate";
  if (coach.averageRating) {
    return (
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1" role="img" aria-label={`Rated ${coach.averageRating.toFixed(1)} out of 5 from ${count} reviews`}>
        <StarRow value={coach.averageRating} onDark={onDark} />
        <span className={`text-sm font-semibold tabular-nums ${onDark ? "text-white" : "text-ink"}`}>{coach.averageRating.toFixed(1)}</span>
        <span className={`text-sm tabular-nums ${muted}`}>({count} reviews)</span>
      </span>
    );
  }
  return (
    <span className={`text-sm ${muted}`}>
      New coach{count > 0 ? ` · ${count} review${count === 1 ? "" : "s"} so far` : ""}
    </span>
  );
}

export function CoachAvatar({ coach, size = "md", className = "" }: { coach: Pick<HumanCoach, "name" | "photoUrl">; size?: "md" | "lg" | "xl"; className?: string }) {
  const cls = `${size === "xl" ? "h-28 w-28 text-4xl sm:h-32 sm:w-32" : size === "lg" ? "h-16 w-16 text-2xl" : "h-12 w-12 text-lg"} ${className}`;
  return coach.photoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={coach.photoUrl} alt="" width={128} height={128} loading="lazy" className={`${cls} shrink-0 rounded-full object-cover`} />
  ) : (
    <span aria-hidden="true" className={`${cls} flex shrink-0 items-center justify-center rounded-full bg-plum font-hero font-bold text-white`}>
      {coach.name.trim()[0]?.toUpperCase() ?? "?"}
    </span>
  );
}

/** One coach in the directory or on a scholarship page. */
export function CoachCard({
  coach,
  bookHref,
  highlightOpportunityId,
  surface = "bg-white",
}: {
  coach: HumanCoach;
  bookHref?: string;
  highlightOpportunityId?: string;
  /** Card tone: white on lilac pages, a lilac tint on white sections. */
  surface?: "bg-white" | "bg-lilac/60";
}) {
  const profile = `/coaches/${coach._id}`;
  // The scholarship being browsed first, then verified wins, then the rest.
  const scholarships = [...coach.scholarships].sort(
    (a, b) =>
      Number(b.opportunityId === highlightOpportunityId) - Number(a.opportunityId === highlightOpportunityId) ||
      Number(!!b.verifiedWin) - Number(!!a.verifiedWin)
  );
  const shown = scholarships.slice(0, 3);
  const more = scholarships.length - shown.length;

  return (
    <li className={`flex min-w-0 flex-col rounded-3xl p-6 ${surface}`}>
      <div className="flex items-start gap-4">
        <CoachAvatar coach={coach} />
        <div className="min-w-0 flex-1">
          <h3 className="font-hero text-lg font-bold leading-snug text-ink">
            <Link href={profile} className="rounded-sm hover:text-plum hover:underline">
              {coach.name}
            </Link>
          </h3>
          <div className="mt-1">
            <CredentialBadge coach={coach} />
          </div>
          <div className="mt-2">
            <RatingLine coach={coach} />
          </div>
        </div>
      </div>

      <p className="mt-4 line-clamp-3 text-sm leading-relaxed text-ink-soft">{coach.bio}</p>

      {shown.length > 0 && (
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate">Coaches for</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {shown.map((s) => (
              <li
                key={s.opportunityId}
                className="inline-flex max-w-full items-center gap-1 rounded-full bg-lilac px-3 py-1 text-sm font-semibold text-plum"
              >
                {s.verifiedWin && <BadgeCheck size={14} aria-label="Verified win" className="shrink-0 text-ok" />}
                <span className="truncate">{s.opportunityTitle}</span>
              </li>
            ))}
            {more > 0 && <li className="px-1 py-1 text-sm text-slate">+{more} more</li>}
          </ul>
        </div>
      )}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-6">
        <p className="font-hero text-xl font-bold tabular-nums text-ink">
          ${Math.round(coach.sessionFeeUSD)}
          <span className="font-sans text-sm font-normal text-slate"> per session</span>
        </p>
        <div className="flex flex-wrap gap-2">
          {bookHref ? (
            <Link href={bookHref} className="btn-brand btn-sm rounded-xl">
              Book a session
            </Link>
          ) : (
            <Link href={profile} className="btn-brand btn-sm rounded-xl" aria-label={`View ${coach.name}'s profile`}>
              View profile
            </Link>
          )}
        </div>
      </div>
      {coach.totalSessions > 0 && (
        <p className="mt-3 text-sm tabular-nums text-slate">
          {coach.totalSessions} session{coach.totalSessions === 1 ? "" : "s"} completed on ScolarNav
        </p>
      )}
    </li>
  );
}
