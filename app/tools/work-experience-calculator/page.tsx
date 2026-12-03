import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd, breadcrumbJsonLd } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";
import { COMMON_TARGETS, RULES_CHECKED } from "@/lib/workExperience";
import WorkExperienceCalculator from "@/components/WorkExperienceCalculator";

export const metadata: Metadata = pageMetadata({
  title: "Work experience hours calculator",
  description:
    "Work out your total hours of work experience for any scholarship, job or visa application: hours per week × weeks per year × years. Free, no sign-up, nothing leaves your device.",
  path: "/tools/work-experience-calculator",
});

export default function WorkExperienceCalculatorPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Work experience calculator", path: "/tools/work-experience-calculator" },
        ])}
      />

      <section className="bg-plum text-white">
        <div className="mx-auto w-full max-w-6xl px-4 pb-12 pt-12 sm:px-6 sm:pb-16 sm:pt-16">
          <p className="text-sm font-semibold text-brand">Free tool</p>
          <h1 className="mt-2 max-w-3xl font-hero text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
            Work experience hours calculator
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/85 sm:text-lg">
            Many scholarships ask for a minimum number of hours of work experience. Add each role you have held and see your total. No
            sign-up, and nothing you type leaves your device.
          </p>
        </div>
      </section>

      <div className="bg-surface">
        <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
          <WorkExperienceCalculator />

          <section aria-labelledby="method-heading" className="mt-16 grid gap-10 lg:grid-cols-2">
            <div>
              <h2 id="method-heading" className="font-hero text-2xl font-bold text-ink">How the hours are counted</h2>
              <div className="mt-4 max-w-prose space-y-4 leading-relaxed text-ink-soft">
                <p>Each role is worked out the same way funders do it:</p>
                <p className="rounded-lg bg-white px-4 py-3 font-semibold text-ink">hours per week × weeks worked per year × years</p>
                <p>
                  For example, a full-time job at 40 hours a week for 50 weeks a year, held for 1 year, is 2,000 hours. Freelance work at 12
                  hours a week for 28 weeks a year, over 3 years, is 1,008 hours. Together that is 3,008 hours. This is the worked example the
                  Swedish Institute gives applicants.
                </p>
                <p>
                  Weeks worked per year starts at 50. Lower it for long holidays, unpaid leave or seasonal work, so you only count weeks you
                  actually worked.
                </p>
                <p>
                  Roles that overlap are both counted. That is fine for, say, weekend volunteering beside a full-time job, as long as the hours
                  are real. Selection panels can ask about your experience at interview.
                </p>
              </div>
            </div>
            <div>
              <h2 className="font-hero text-2xl font-bold text-ink">What counts depends on the scholarship</h2>
              <p className="mt-4 max-w-prose leading-relaxed text-ink-soft">
                The sum is the same everywhere, but scholarships accept different kinds of work. Check the rules of the one you are applying
                to, and untick any role it does not accept. Two common examples:
              </p>
              <dl className="mt-4 max-w-prose space-y-5 leading-relaxed text-ink-soft">
                {COMMON_TARGETS.map((t) => (
                  <div key={t.id}>
                    <dt className="font-semibold text-ink">
                      {t.name}: {t.hours.toLocaleString("en-GB")} hours
                    </dt>
                    <dd className="mt-1">
                      {t.notes.join(" ")}{" "}
                      <a href={t.source.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-plum underline">
                        {t.source.label}
                        <span className="sr-only"> (opens in a new tab)</span>
                      </a>
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-5 text-sm text-slate">
                Rules checked against the funders&apos; own pages on {RULES_CHECKED}. They can change between application cycles, so confirm on
                the official page before you apply. This calculator gives an estimate; the funder&apos;s own count is the one that decides.
              </p>
            </div>
          </section>

          <section className="mt-16 rounded-xl bg-white p-6 sm:p-8">
            <h2 className="font-hero text-2xl font-bold text-ink">Find scholarships you already qualify for</h2>
            <p className="mt-2 max-w-prose leading-relaxed text-ink-soft">
              Upload your CV once and ScolarNav checks it against each scholarship&apos;s real requirements, including work experience. Free to
              start.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/register" className="btn-brand">Create a free account</Link>
              <Link href="/discover" className="btn-secondary">Browse scholarships</Link>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
