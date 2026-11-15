import Link from "next/link";
import type { Crumb } from "@/lib/jsonld";

/** Visible breadcrumb trail. Pair with breadcrumbJsonLd() using the same crumbs. */
export default function Breadcrumbs({ crumbs, onDark = false }: { crumbs: Crumb[]; onDark?: boolean }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-5">
      <ol className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono ${onDark ? "text-white/75" : "text-slate"}`}>
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          return (
            <li key={c.path} className="flex items-center gap-2 min-w-0">
              {last ? (
                <span aria-current="page" className={`truncate max-w-[60vw] ${onDark ? "text-white" : "text-ink-soft"}`}>{c.name}</span>
              ) : (
                <Link href={c.path} className={`transition-colors ${onDark ? "hover:text-white focus-visible:outline-white" : "hover:text-forest"}`}>{c.name}</Link>
              )}
              {!last && <span aria-hidden="true">/</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
