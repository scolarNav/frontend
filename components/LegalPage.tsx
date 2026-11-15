import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { siteConfig } from "@/lib/site";

export interface LegalSection {
  /** Anchor id, e.g. "your-rights". */
  id: string;
  title: string;
  body: React.ReactNode;
}

/** Link style inside legal text. */
export const legalLink = "font-semibold text-plum underline underline-offset-2 hover:text-brand-deep";
/** Bulleted list inside legal text. */
export const legalList = "list-disc space-y-2 pl-5";
/** A sub-heading inside a section (for example "Account information"). */
export const legalSubheading = "pt-2 font-semibold text-ink";

/** The support address as a link, for use inside section text. */
export function SupportEmail() {
  return (
    <a href={`mailto:${siteConfig.supportEmail}`} className={legalLink}>
      {siteConfig.supportEmail}
    </a>
  );
}

/**
 * Layout for the privacy policy and the terms: a plum header, a contents list (sticky beside the text from lg up,
 * a collapsible list above it on smaller screens) and the numbered sections in one white card on the lilac page.
 */
export default function LegalPage({
  title,
  updated,
  summary,
  sections,
  other,
}: {
  title: string;
  updated: string;
  summary?: React.ReactNode;
  sections: LegalSection[];
  /** The other legal page, linked at the end. */
  other: { href: string; label: string };
}) {
  const contents = (
    <ol className="space-y-1">
      {sections.map((s, i) => (
        <li key={s.id}>
          <a
            href={`#${s.id}`}
            className="flex min-h-touch items-center gap-3 rounded-lg px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <span className="w-5 shrink-0 tabular-nums text-slate">{i + 1}.</span>
            {s.title}
          </a>
        </li>
      ))}
    </ol>
  );

  return (
    <div className="bg-lilac pb-16">
      <header className="bg-plum text-white">
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-12 sm:px-6 sm:pb-16 sm:pt-16">
          <p className="text-sm font-semibold text-white/70">Legal</p>
          <h1 className="mt-2 font-hero text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl">{title}</h1>
          <p className="mt-3 text-sm text-white/70">Last updated {updated}</p>
          {summary && <p className="mt-6 max-w-2xl text-base leading-relaxed text-white/85 sm:text-lg">{summary}</p>}
        </div>
      </header>

      <div className="mx-auto mt-8 grid max-w-6xl gap-8 px-4 sm:px-6 lg:mt-12 lg:grid-cols-12">
        {/* Contents: collapsible above the text on small screens, sticky beside it from lg up. */}
        <details className="group rounded-3xl bg-white p-2 lg:hidden">
          <summary className="summary-plain flex min-h-touch cursor-pointer items-center justify-between rounded-2xl px-4 font-semibold text-ink">
            On this page
            <ChevronDown size={18} aria-hidden="true" className="text-slate transition-transform duration-150 group-open:rotate-180" />
          </summary>
          <nav aria-label="On this page" className="px-1 pb-2 pt-1">{contents}</nav>
        </details>
        <aside className="hidden lg:col-span-4 lg:block">
          <nav aria-label="On this page" className="sticky top-24">
            <p className="px-3 text-sm font-semibold text-ink">On this page</p>
            <div className="mt-2">{contents}</div>
          </nav>
        </aside>

        <article className="rounded-3xl bg-white p-6 sm:p-10 lg:col-span-8">
          <div className="space-y-10">
            {sections.map((s, i) => (
              <section key={s.id} id={s.id} aria-labelledby={`${s.id}-heading`} className="scroll-mt-24">
                <h2 id={`${s.id}-heading`} className="font-hero text-xl font-bold leading-snug text-ink sm:text-2xl">
                  <span className="tabular-nums text-slate">{i + 1}.</span> {s.title}
                </h2>
                <div className="mt-3 max-w-prose space-y-3 text-base leading-relaxed text-ink-soft">{s.body}</div>
              </section>
            ))}
          </div>

          <div className="mt-12 flex flex-col gap-3 border-t border-rule pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate">
              Questions? Email <SupportEmail />.
            </p>
            <Link href={other.href} className={`${legalLink} text-sm`}>
              Read the {other.label.toLowerCase()}
            </Link>
          </div>
        </article>
      </div>
    </div>
  );
}
