import Link from "next/link";
import type { Opportunity } from "@/lib/types";
import { opportunityPath } from "@/lib/paths";

/**
 * Where each card sits. On phones: a loose zig-zag stack, each card only touching the edge of the one above,
 * so every title stays readable. From sm up: the fan, later cards overlapping earlier ones.
 */
const PLACEMENT = [
  "self-start -rotate-2 sm:absolute sm:left-0 sm:top-0 sm:rotate-6",
  "-mt-3 self-end rotate-2 sm:absolute sm:right-0 sm:top-20 sm:mt-0 sm:rotate-12",
  "-mt-3 self-start -rotate-1 sm:absolute sm:bottom-0 sm:left-0 sm:mt-0 sm:-rotate-3",
];

function daysLeft(deadline: string): number {
  return Math.max(0, Math.ceil((new Date(deadline).getTime() - Date.now()) / 86_400_000));
}

/**
 * Up to three open opportunities with the nearest deadlines, fanned out as tilted cards.
 * Each card links to its opportunity. Renders nothing when there are none.
 */
export default function HeroDeadlineCards({ opportunities }: { opportunities: Opportunity[] }) {
  const cards = opportunities.filter((o) => o.deadline).slice(0, PLACEMENT.length);
  if (cards.length === 0) return null;

  return (
    <ul aria-label="Deadlines coming up" className="flex w-full max-w-sm flex-col sm:relative sm:block sm:h-96 sm:max-w-xl">
      {cards.map((o, i) => {
        const days = daysLeft(o.deadline!);
        const where = o.country && o.country !== "Multiple" ? o.country : "Several countries";
        const closes = new Date(o.deadline!).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Lagos" });
        return (
          <li key={o._id} className={`relative w-72 sm:w-80 ${PLACEMENT[i]}`}>
            <Link
              href={opportunityPath(o)}
              className="block rounded-xl bg-white p-4 shadow-overlay sm:p-5 transition-transform duration-200 ease-out hover:-translate-y-1 focus-visible:outline-white motion-reduce:transition-none motion-reduce:hover:translate-y-0"
            >
              <span className={`inline-flex rounded-md px-2.5 py-1 text-xs font-bold text-white ${days <= 3 ? "bg-ember" : "bg-brand"}`}>
                {days === 0 ? "Closes today" : `${days} day${days === 1 ? "" : "s"} left`}
              </span>
              <p className="mt-3 line-clamp-2 text-lg font-bold leading-snug text-ink sm:text-xl">{o.title}</p>
              <p className="mt-2 truncate text-sm text-ink-soft">
                {where} &middot; closes {closes}
              </p>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
