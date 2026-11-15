import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Compass, Globe, LayoutDashboard, Search, Users } from "lucide-react";
import ErrorScreen from "@/components/ErrorScreen";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

const LINKS = [
  { href: "/discover", title: "Discover scholarships", body: "Search every open scholarship, fellowship and programme.", Icon: Compass },
  { href: "/countries", title: "Country guides", body: "Costs, visas and funding culture, country by country.", Icon: Globe },
  { href: "/coaches", title: "Find a coach", body: "Talk to someone who won the scholarship you want.", Icon: Users },
  { href: "/dashboard", title: "Your dashboard", body: "Your saved scholarships, deadlines and next steps.", Icon: LayoutDashboard },
];

export default function NotFound() {
  return (
    <ErrorScreen
      eyebrow="Error 404"
      code={
        <>
          4<span className="text-brand">0</span>4
        </>
      }
      title="We couldn't find that page"
      body="The link may be wrong, or the page may have moved. Search for what you need, or start from one of the pages below."
      actions={
        // A plain GET form: works without JavaScript and lands on Discover with the search filled in.
        <form action="/discover" method="get" role="search" className="flex max-w-xl items-center gap-2 rounded-2xl bg-white p-1.5 pl-4 shadow-raised">
          <Search size={20} className="shrink-0 text-slate" aria-hidden="true" />
          <label htmlFor="nf-q" className="sr-only">Search scholarships</label>
          <input
            id="nf-q"
            name="q"
            type="search"
            placeholder="Search scholarships, e.g. Chevening"
            className="min-h-touch min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-slate"
          />
          <button type="submit" className="btn-brand shrink-0 rounded-xl">Search</button>
        </form>
      }
    >
      <ul className="relative z-10 -mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {LINKS.map(({ href, title, body, Icon }) => (
          <li key={href}>
            <Link href={href} className="group flex h-full flex-col rounded-3xl bg-white p-6 shadow-raised transition-transform hover:-translate-y-0.5">
              <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center rounded-xl bg-lilac text-plum">
                <Icon size={20} />
              </span>
              <span className="mt-4 font-hero text-lg font-bold text-ink group-hover:text-plum">{title}</span>
              <span className="mt-1 flex-1 text-sm leading-relaxed text-ink-soft">{body}</span>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-plum">
                Go <ArrowRight size={14} aria-hidden="true" className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-sm text-ink-soft">
        Followed a link from ScolarNav and ended up here?{" "}
        <a href={`mailto:${siteConfig.supportEmail}?subject=${encodeURIComponent("Broken link on ScolarNav")}`} className="font-semibold text-plum hover:underline">
          Tell us
        </a>{" "}
        and we&apos;ll fix it.
      </p>
    </ErrorScreen>
  );
}
