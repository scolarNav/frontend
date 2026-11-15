"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { CountryGuideSummary } from "@/lib/opportunities";
import { countryMedia } from "@/lib/country-media";
import { shortLanguage } from "@/lib/country-language";

/** Fields a student can filter by. Matched as keywords, because `bestFor` entries vary ("Mining Engineering"). */
const FIELDS = ["Engineering", "Computer Science", "Medicine", "Law"];

const matchesField = (c: CountryGuideSummary, field: string) =>
  c.bestFor.some((b) => b.toLowerCase().includes(field.toLowerCase()));

const chip = (active: boolean) =>
  `inline-flex min-h-touch items-center rounded-full px-4 text-sm transition-colors ${
    active ? "bg-plum font-semibold text-white" : "text-ink-soft ring-1 ring-inset ring-control hover:bg-lilac hover:text-plum"
  }`;

/** Field filter that overlaps the hero, then the grid of country guide cards. */
export default function CountryGuidesExplorer({ countries }: { countries: CountryGuideSummary[] }) {
  const [field, setField] = useState<string | null>(null);
  const shown = field ? countries.filter((c) => matchesField(c, field)) : countries;
  // Living-cost bars are relative to the most expensive destination, so they compare countries at a glance.
  const maxCost = Math.max(...countries.map((c) => c.avgMonthlyExpensesUSD), 1);

  return (
    <>
      <div className="relative z-10 mx-auto -mt-8 w-full max-w-6xl px-4 sm:px-6">
        <div role="group" aria-labelledby="field-filter-label" className="flex flex-wrap items-center gap-2 rounded-2xl bg-white px-4 py-3 shadow-raised ring-1 ring-rule sm:gap-3 sm:px-5">
          <p id="field-filter-label" className="mr-1 w-full font-hero text-sm text-ink sm:w-auto">Show me where I can study</p>
          <button type="button" aria-pressed={field === null} onClick={() => setField(null)} className={chip(field === null)}>
            All countries
          </button>
          {FIELDS.map((f) => (
            <button key={f} type="button" aria-pressed={field === f} onClick={() => setField(f)} className={chip(field === f)}>
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="mx-auto w-full max-w-6xl px-4 pb-8 pt-10 sm:px-6 sm:pt-12">
        <p className="sr-only" aria-live="polite">
          {field ? `${shown.length} countries for ${field}` : `${shown.length} countries`}
        </p>

        {shown.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center ring-1 ring-rule">
            <p className="font-hero text-xl text-ink">No guide lists {field} yet.</p>
            <button type="button" onClick={() => setField(null)} className="btn-brand mt-5">Show all countries</button>
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((c) => {
              const photo = countryMedia(c.code)?.photos[0];
              const pct = Math.round((c.avgMonthlyExpensesUSD / maxCost) * 100);
              return (
                <li key={c.code}>
                  <Link
                    href={`/countries/${c.code}`}
                    className="group flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-raised ring-1 ring-rule transition-transform duration-200 ease-out hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                  >
                    <div className="relative">
                      {photo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={photo.src}
                          alt={`${photo.place}, ${c.name}`}
                          width={1280}
                          height={720}
                          loading="lazy"
                          decoding="async"
                          className="aspect-video w-full bg-surface-2 object-cover"
                        />
                      ) : (
                        <div aria-hidden="true" className="aspect-video w-full bg-lilac" />
                      )}
                      <span className="absolute left-3 top-3 rounded-full bg-lilac px-2.5 py-1 text-xs font-semibold text-plum">
                        {shortLanguage(c.applicationLanguage)}
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col p-5 font-hero">
                      <h2 className="text-3xl font-bold leading-tight tracking-tight text-ink sm:text-4xl">{c.name}</h2>
                      <p className="mt-3 text-sm leading-relaxed text-ink-soft">{c.tagline}</p>

                      <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Best for">
                        {c.bestFor.slice(0, 4).map((b) => (
                          <li key={b} className="rounded-full bg-lilac px-2.5 py-1 text-xs font-semibold text-plum">{b}</li>
                        ))}
                      </ul>

                      <div className="mt-auto pt-6">
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="text-xs text-slate">Living cost</span>
                          <span className="text-lg font-semibold text-ink">
                            ~${c.avgMonthlyExpensesUSD.toLocaleString("en-US")}
                            <span className="text-sm font-normal text-slate"> / mo</span>
                          </span>
                        </div>
                        <div aria-hidden="true" className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
                          <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
                        </div>

                        <p className="mt-5 flex items-center gap-1.5 border-t border-rule pt-4 text-sm font-semibold text-ink transition-colors group-hover:text-plum">
                          Read the {c.name} guide
                          <ArrowRight size={16} aria-hidden="true" className="transition-transform duration-150 group-hover:translate-x-0.5" />
                        </p>
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
