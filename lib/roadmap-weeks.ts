/**
 * Dates for the week-by-week roadmap. Same rule as the API (services/weeklyRoadmap.ts): week 1 starts on
 * the UTC date the roadmap was generated, week N starts 7 × (N − 1) days later.
 */
const DAY = 86400000;

const utcMidnight = (d: Date) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
const compact = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");

export function weekStartDate(generatedAt: string, week: number): Date {
  return new Date(utcMidnight(new Date(generatedAt)) + (week - 1) * 7 * DAY);
}

/** 1-based week number today; 0 before the roadmap starts. */
export function currentWeek(generatedAt: string, now = new Date()): number {
  const days = Math.floor((utcMidnight(now) - utcMidnight(new Date(generatedAt))) / DAY);
  return days < 0 ? 0 : Math.floor(days / 7) + 1;
}

export function shortDate(d: Date): string {
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

/** Prefilled "Add to Google Calendar" link: one all-day event across the whole week. */
export function googleWeekLink(opts: { week: number; label: string; start: Date; tasks: string[]; milestone?: string; pageUrl: string }): string {
  const end = new Date(opts.start.getTime() + 7 * DAY);
  const details = [
    ...(opts.milestone ? [`Milestone: ${opts.milestone}`, ""] : []),
    ...opts.tasks.map((t) => `• ${t}`),
    "",
    opts.pageUrl,
  ].join("\n");
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: `Week ${opts.week}: ${opts.label} (ScolarNav roadmap)`,
    dates: `${compact(opts.start)}/${compact(end)}`,
    details,
  });
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}
