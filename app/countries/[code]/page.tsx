import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, ChevronRight } from "lucide-react";
import Breadcrumbs from "@/components/Breadcrumbs";
import CountryPhoto from "@/components/CountryPhoto";
import { JsonLd, breadcrumbJsonLd, type Crumb } from "@/lib/jsonld";
import { fetchCountryGuide } from "@/lib/opportunities";
import { pageMetadata } from "@/lib/seo";
import { countryByValue } from "@/lib/taxonomy";
import { countryMedia } from "@/lib/country-media";
import type { CountryGuide } from "@/lib/types";

export const revalidate = 3600;

/** "IELTS Academic (min 6.5)" -> "IELTS", "DELF/DALF B2+ for ..." -> "DELF/DALF". */
const testName = (t: string) => t.split(/\s+/)[0];

/** "September" -> "Sep", "January/February" -> "Jan/Feb". */
const shortMonths = (m: string) => m.replace(/[A-Za-z]+/g, (w) => w.slice(0, 3));

function Section({
  id,
  eyebrow,
  title,
  intro,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  intro?: string;
  children?: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="mt-20 sm:mt-24">
      <p className="text-xs font-semibold text-slate">{eyebrow}</p>
      <h2 id={id} className="mt-2 max-w-3xl font-hero text-3xl font-bold leading-tight tracking-tight text-ink sm:text-4xl">
        {title}
      </h2>
      {intro && <p className="mt-4 max-w-2xl text-sm leading-relaxed text-ink-soft sm:text-base">{intro}</p>}
      {children}
    </section>
  );
}

/**
 * Four steps that hold for every student visa. The language step uses the country's own tests, and the
 * country's visa paragraph sits under the section heading for the specifics.
 */
function visaSteps(g: CountryGuide) {
  const tests = g.commonLanguageTests.slice(0, 2).join(". ");
  return [
    { title: "Get your offer", body: `Accept a place at a university in ${g.name}. Its acceptance letter starts your visa application.` },
    { title: "Prove your language", body: g.requiresLanguageTest ? `${tests}.` : `Not always required. ${tests}.` },
    { title: "Show your funds", body: `Evidence you can cover fees and living costs, around $${g.avgMonthlyExpensesUSD.toLocaleString("en-US")} a month.` },
    { title: "Apply and wait", body: "Submit your student visa application with these documents, then wait for the decision." },
  ];
}

export async function generateMetadata({ params }: { params: { code: string } }): Promise<Metadata> {
  const guide = await fetchCountryGuide(params.code);
  if (!guide) return { title: "Country guide not found", robots: { index: false, follow: false } };
  return pageMetadata({
    title: `Study in ${guide.name}: Student Guide`,
    description: `${guide.tagline}. ${guide.overview}`,
    path: `/countries/${guide.code}`,
  });
}

export default async function CountryDetailPage({ params }: { params: { code: string } }) {
  const guide = await fetchCountryGuide(params.code);
  if (!guide) notFound();

  const photos = countryMedia(guide.code)?.photos ?? [];
  const hero = photos[0];
  const listing = countryByValue(guide.name);
  const browseHref = listing ? `/opportunities/country/${listing.slug}` : "/discover";
  const crumbs: Crumb[] = [
    { name: "Home", path: "/" },
    { name: "Country guides", path: "/countries" },
    { name: guide.name, path: `/countries/${guide.code}` },
  ];

  const facts = [
    { value: `$${guide.avgMonthlyExpensesUSD.toLocaleString("en-US")}`, label: "Average per month" },
    guide.requiresLanguageTest && guide.commonLanguageTests[0]
      ? { value: testName(guide.commonLanguageTests[0]), label: "Language test required" }
      : { value: "Not always", label: "Language test needed" },
    { value: String(guide.intakeMonths.length), label: guide.intakeMonths.length === 1 ? "Intake a year" : "Intakes a year" },
    { value: guide.intakeMonths.map(shortMonths).join(" · "), label: "Intake months" },
  ];

  return (
    <>
      <JsonLd data={breadcrumbJsonLd(crumbs)} />

      {/* Hero: the country's lead photo under a plum wash. */}
      <section className="relative bg-plum bg-gradient-to-b from-plum to-[#231924] text-white">
        {hero && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={hero.src}
            alt=""
            width={1280}
            height={720}
            loading="eager"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
        <div aria-hidden="true" className="absolute inset-0 bg-plum/90" />

        <div className="relative mx-auto w-full max-w-6xl px-4 pb-28 pt-12 sm:px-6 sm:pb-32 sm:pt-16">
          <Breadcrumbs crumbs={crumbs} onDark />
          <h1 className="mt-6 font-hero text-5xl font-bold leading-none tracking-tight text-white sm:text-6xl">{guide.name}</h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-white/85 sm:text-lg">{guide.tagline}.</p>
          {hero && (
            <p className="mt-8 text-xs text-white/60">
              {hero.place} ·{" "}
              <a href={hero.source} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:text-white hover:underline focus-visible:outline-white">
                Photo: {hero.author}, {hero.license}
              </a>
            </p>
          )}
        </div>
      </section>

      <div className="mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6">
        {/* Quick facts, overlapping the hero */}
        <dl className="relative z-10 -mt-14 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {facts.map((f) => (
            <div key={f.label} className="flex flex-col-reverse rounded-xl bg-white p-5 shadow-raised ring-1 ring-rule">
              <dt className="mt-1 text-xs text-slate">{f.label}</dt>
              <dd className="font-hero text-2xl font-bold leading-tight text-ink sm:text-3xl">{f.value}</dd>
            </div>
          ))}
        </dl>

        <Section id="overview" eyebrow="Overview" title={guide.overviewHeadline ?? `What studying in ${guide.name} looks like.`} intro={guide.overview}>
          {photos[1] && <div className="mt-8"><CountryPhoto photo={photos[1]} country={guide.name} className="h-56 rounded-2xl sm:h-72" /></div>}
        </Section>

        <Section id="scholarships" eyebrow="Scholarship culture" title="Where the funding comes from." intro={guide.scholarshipCulture}>
          {guide.popularScholarships.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-2" aria-label="Key scholarships">
              {guide.popularScholarships.map((s) => (
                <li key={s} className="rounded-full bg-lilac px-3 py-1.5 text-sm font-semibold text-plum">{s}</li>
              ))}
            </ul>
          )}
        </Section>

        <Section id="costs" eyebrow="Cost of living" title="Build your own budget." intro={guide.livingCosts}>
          {photos[2] && <div className="mt-8"><CountryPhoto photo={photos[2]} country={guide.name} className="h-56 rounded-2xl sm:h-72" /></div>}
        </Section>

        <Section id="visa" eyebrow="Visa process" title="Four steps to the student visa." intro={guide.visaProcess}>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {visaSteps(guide).map((s, i) => (
              <li key={s.title} className="rounded-2xl bg-lilac p-5">
                <span aria-hidden="true" className="font-hero text-3xl font-bold leading-none text-brand-deep">{i + 1}</span>
                <h3 className="mt-4 font-hero text-base font-semibold text-ink">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{s.body}</p>
              </li>
            ))}
          </ol>
        </Section>

        {guide.topUniversities.length > 0 && (
          <Section id="universities" eyebrow="Top universities" title="Names that carry weight.">
            <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {guide.topUniversities.map((u, i) => (
                <li key={u} className="rounded-2xl bg-lilac p-5">
                  <span aria-hidden="true" className="font-hero text-3xl font-bold leading-none text-brand-deep">{i + 1}</span>
                  <h3 className="mt-4 font-hero text-base font-semibold text-ink">{u}</h3>
                </li>
              ))}
            </ol>
          </Section>
        )}

        {guide.bestFor.length > 0 && (
          <section aria-labelledby="best-for" className="mt-14">
            <h2 id="best-for" className="text-xs font-semibold text-slate">Best for</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {guide.bestFor.map((b) => (
                <li key={b} className="rounded-full px-4 py-1.5 text-sm text-ink-soft ring-1 ring-inset ring-control">{b}</li>
              ))}
            </ul>
          </section>
        )}

        <Section id="assessment" eyebrow="Honest assessment" title="The good, and the real talk.">
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl bg-lilac p-6 sm:p-8">
              <h3 className="font-hero text-xl font-semibold text-ink sm:text-2xl">Why students choose {guide.name}</h3>
              <ul className="mt-5 space-y-3">
                {guide.pros.map((p) => (
                  <li key={p} className="flex gap-3 text-sm leading-relaxed text-ink-soft">
                    <Check size={18} className="mt-0.5 shrink-0 text-ok" aria-hidden="true" />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl bg-lilac p-6 sm:p-8">
              <h3 className="font-hero text-xl font-semibold text-ink sm:text-2xl">What to prepare for</h3>
              <ul className="mt-5 space-y-3">
                {guide.cons.map((c) => (
                  <li key={c} className="flex gap-3 text-sm leading-relaxed text-ink-soft">
                    <ChevronRight size={18} className="mt-0.5 shrink-0 text-brand-deep" aria-hidden="true" />
                    {c}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Section>

        <div className="mt-14 flex flex-wrap gap-3">
          <Link href={browseHref} className="btn-brand">Browse {guide.name} scholarships</Link>
          <Link href="/mentor" className="btn-secondary">Ask your mentor about {guide.name}</Link>
        </div>
      </div>
    </>
  );
}
