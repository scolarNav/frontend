import type { Metadata } from "next";
import Image from "next/image";
import { JsonLd, breadcrumbJsonLd } from "@/lib/jsonld";
import { fetchCountryGuides } from "@/lib/opportunities";
import { pageMetadata } from "@/lib/seo";
import { distinctLanguages } from "@/lib/country-language";
import { EmptyState } from "@/components/ui/States";
import CountryGuidesExplorer from "@/components/CountryGuidesExplorer";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Study Abroad Country Guides",
  description:
    "Honest breakdowns of each study destination: scholarship culture, cost of living, visa process, intakes and what type of student thrives there.",
  path: "/countries",
});

export default async function CountriesPage() {
  const countries = await fetchCountryGuides();
  const languages = distinctLanguages(countries.map((c) => c.applicationLanguage));

  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Country guides", path: "/countries" }])} />

      <section className="overflow-hidden bg-plum bg-gradient-to-b from-plum to-[#231924] text-white relative">
        {/* Globe lines, decorative. Anchored to the right edge and cropped by the section. */}
        <Image
          src="/assets/Group 17.png"
          alt=""
          aria-hidden="true"
          width={562}
          height={689}
          priority
          className="pointer-events-none absolute inset-y-0 right-0 hidden h-full w-auto md:block"
        />

        <div className="relative mx-auto w-full max-w-6xl px-4 pb-20 pt-14 font-hero sm:px-6 sm:pb-24 sm:pt-20">
          <h1 className="max-w-2xl text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl">
            Where do you want
            <br />
            <span className="text-brand">to study?</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-white/85 sm:text-lg">
            Honest breakdowns of each country&apos;s scholarship culture, cost of living, visa process, and what type of student thrives there.
          </p>

          {countries.length > 0 && (
            <dl className="mt-8 flex flex-wrap gap-x-12 gap-y-4">
              {/* Label below the number visually, but read first. */}
              <div className="flex flex-col-reverse">
                <dt className="mt-1 text-sm text-white/80">Country guides</dt>
                <dd className="text-3xl font-bold leading-none text-white sm:text-4xl">{countries.length}</dd>
              </div>
              <div className="flex flex-col-reverse">
                <dt className="mt-1 text-sm text-white/80">Application languages</dt>
                <dd className="text-3xl font-bold leading-none text-white sm:text-4xl" title={languages.join(", ")}>{languages.length}</dd>
              </div>
            </dl>
          )}
        </div>
      </section>

      {countries.length > 0 ? (
        <CountryGuidesExplorer countries={countries} />
      ) : (
        <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
          <EmptyState title="Guides are unavailable right now" description="Country guides could not be loaded. Please check back soon." />
        </div>
      )}
    </>
  );
}
