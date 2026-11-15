import Link from "next/link";
import { Clock, CalendarClock, CircleCheck, CircleSlash, CircleHelp, Hourglass } from "lucide-react";
import { Opportunity } from "@/lib/types";
import { opportunityPath } from "@/lib/paths";
import { knownProvider } from "@/lib/opportunities";
import { levelByValue } from "@/lib/taxonomy";

// "portal" is the signed-in Discover card (tags, title, then country and a status dot). The others are kept so
// existing callers that pass a size variant keep compiling; they render the standard card.
export type CardVariant = "featured" | "default" | "compact" | "portal";

const TYPE_LABELS: Record<string, string> = {
  scholarship: "Scholarship",
  study_program: "Study program",
  immigration_pathway: "Immigration pathway",
  incubator: "Incubator",
  fellowship: "Fellowship",
};

function daysUntil(dateStr?: string): number | null {
  if (!dateStr) return null;
  const diff = new Date(dateStr).getTime() - Date.now();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

function formatShortDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Lagos",
  });
}

type StatusKind = "open" | "closing-soon" | "urgent" | "opening-soon" | "get-ready" | "closed" | "tba";

function getStatus(d: number | null, o: number | null): StatusKind {
  if (o !== null && o > 0) return o <= 14 ? "get-ready" : "opening-soon";
  if (d === null) return "tba";
  if (d < 0) return "closed";
  if (d <= 3) return "urgent";
  if (d <= 14) return "closing-soon";
  return "open";
}

// Each status pairs a colour with an icon and a word, so colour is never the only signal.
const STATUS_CONFIG: Record<StatusKind, { label: string; pill: string; Icon: typeof Clock }> = {
  urgent: { label: "Closing", pill: "bg-danger-soft text-danger", Icon: Clock },
  "closing-soon": { label: "Closing soon", pill: "bg-warn-soft text-warn", Icon: Clock },
  open: { label: "Open", pill: "bg-ok-soft text-ok", Icon: CircleCheck },
  "get-ready": { label: "Opens soon", pill: "bg-info-soft text-info", Icon: CalendarClock },
  "opening-soon": { label: "Upcoming", pill: "bg-info-soft text-info", Icon: CalendarClock },
  closed: { label: "Closed", pill: "bg-surface text-slate", Icon: CircleSlash },
  tba: { label: "Dates to be announced", pill: "bg-surface text-slate", Icon: Hourglass },
};

function dateLine(status: StatusKind, d: number | null, deadline?: string, applicationOpens?: string): React.ReactNode {
  switch (status) {
    case "urgent":
      return (
        <>
          <span className="font-semibold text-danger">{d === 0 ? "Closes today" : `Closes in ${d} day${d !== 1 ? "s" : ""}`}</span>
          {deadline && <span className="text-slate"> · {formatShortDate(deadline)}</span>}
        </>
      );
    case "closing-soon":
      return (
        <>
          <span className="font-semibold text-warn">{d} days left</span>
          {deadline && <span className="text-slate"> · {formatShortDate(deadline)}</span>}
        </>
      );
    case "open":
      return deadline ? (
        <>
          <span className="text-slate">Closes </span>
          <span className="font-semibold text-ink">{formatShortDate(deadline)}</span>
        </>
      ) : (
        <span className="text-slate">Open, deadline to be announced</span>
      );
    case "get-ready":
    case "opening-soon":
      return (
        <>
          <span className="text-slate">Opens </span>
          <span className="font-semibold text-ink">{applicationOpens ? formatShortDate(applicationOpens) : "soon"}</span>
        </>
      );
    case "closed":
      return <span className="text-slate">{deadline ? `Closed ${formatShortDate(deadline)}` : "Closed"}</span>;
    default:
      return <span className="text-slate">Application dates not announced yet</span>;
  }
}

/** One short status for the portal card: the words carry the meaning, the dot adds colour. */
function portalStatus(status: StatusKind, d: number | null, deadline?: string, applicationOpens?: string): { text: string; dot: string } {
  const short = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Lagos" });
  switch (status) {
    case "urgent":
    case "closing-soon":
      return { text: d === 0 ? "Closes today" : `${d} day${d === 1 ? "" : "s"} left`, dot: "bg-danger" };
    case "open":
      return { text: deadline ? `Closes ${short(deadline)}` : "Open now", dot: "bg-ok" };
    case "get-ready":
    case "opening-soon":
      return { text: applicationOpens ? `Opens ${short(applicationOpens)}` : "Opens soon", dot: "bg-info" };
    case "closed":
      return { text: "Closed", dot: "bg-control" };
    default:
      return { text: "Dates to be announced", dot: "bg-control" };
  }
}

export default function OpportunityCard({
  opportunity,
  variant,
}: {
  opportunity: Opportunity;
  variant?: CardVariant;
}) {
  const d = daysUntil(opportunity.deadline);
  const o = daysUntil(opportunity.applicationOpens);
  const status = getStatus(d, o);
  const { label, pill, Icon } = STATUS_CONFIG[status];

  const level = opportunity.degreeLevel !== "none" ? levelByValue(opportunity.degreeLevel)?.label : undefined;
  const provider = knownProvider(opportunity.provider);

  if (variant === "portal") {
    const ps = portalStatus(status, d, opportunity.deadline, opportunity.applicationOpens);
    const where = opportunity.country && opportunity.country !== "Multiple" ? opportunity.country : provider || "Several countries";
    return (
      <Link
        href={opportunityPath(opportunity)}
        className="group block h-full rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
      >
        <article className="flex h-full flex-col rounded-2xl bg-white p-6 shadow-raised ring-1 ring-ink/70 transition-transform duration-200 ease-out group-hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0 sm:p-7">
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-lilac px-3 py-1 text-xs font-semibold text-plum">{TYPE_LABELS[opportunity.type] ?? opportunity.type}</span>
            {level && <span className="rounded-full bg-lilac px-3 py-1 text-xs font-semibold text-plum">{level}</span>}
          </div>
          <h3 className="mt-4 line-clamp-3 flex-1 font-hero text-xl font-bold leading-snug text-ink transition-colors group-hover:text-plum">{opportunity.title}</h3>
          <div className="mt-6 flex items-center justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-ink-soft">{where}</span>
            <span className="flex shrink-0 items-center gap-2 text-ink-soft">
              <span aria-hidden="true" className={`h-2 w-2 rounded-full ${ps.dot}`} />
              {ps.text}
            </span>
          </div>
        </article>
      </Link>
    );
  }

  return (
    <Link
      href={opportunityPath(opportunity)}
      className="group block h-full rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
    >
      <article className="flex h-full flex-col rounded-2xl bg-white p-5 shadow-raised ring-1 ring-rule-strong transition-transform duration-200 ease-out group-hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            <span className="rounded-full bg-lilac px-2.5 py-1 text-xs font-semibold text-plum">{TYPE_LABELS[opportunity.type] ?? opportunity.type}</span>
            {level && <span className="rounded-full bg-lilac px-2.5 py-1 text-xs font-semibold text-plum">{level}</span>}
          </div>
          <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold ${pill}`}>
            <Icon size={12} aria-hidden="true" />
            {label}
          </span>
        </div>

        <h3 className="mt-3 line-clamp-3 font-hero text-lg font-semibold leading-snug text-ink transition-colors group-hover:text-plum">{opportunity.title}</h3>

        <p className="mt-1.5 line-clamp-2 text-sm text-ink-soft">
          {[provider, opportunity.country && opportunity.country !== "Multiple" ? opportunity.country : null].filter(Boolean).join(" · ")}
        </p>

        <p className="mt-auto pt-4 font-mono text-sm">{dateLine(status, d, opportunity.deadline, opportunity.applicationOpens)}</p>
      </article>
    </Link>
  );
}
