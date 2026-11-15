import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import GraduatesBand from "@/components/GraduatesBand";
import HomeBrowse, { PREVIEW_SIZE } from "@/components/HomeBrowse";
import HomeHero from "@/components/HomeHero";
import { CvPlanPanel, FourWays } from "@/components/HomeSections";
import { JsonLd, itemListJsonLd, organizationJsonLd, websiteJsonLd } from "@/lib/jsonld";
import { parsePage } from "@/lib/listing-route";
import { fetchOpportunityList } from "@/lib/opportunities";
import { opportunityPath } from "@/lib/paths";
import { pageMetadata } from "@/lib/seo";
import { siteConfig } from "@/lib/site";

// Rendered per request (the API is not reachable at build time on every host); the data fetch itself
// is cached for an hour by Next's data cache and tag-revalidated by the backend.
export const dynamic = "force-dynamic";

type Props = { searchParams: { page?: string } };

export function generateMetadata(): Metadata {
  const base = pageMetadata({ title: siteConfig.name, description: siteConfig.description, path: "/" });
  const title = `${siteConfig.name} — ${siteConfig.tagline}`;
  // The home title is absolute: the "%s | ScolarNav" template would repeat the brand.
  return {
    ...base,
    title: { absolute: title },
    openGraph: { ...base.openGraph, title },
    twitter: { ...base.twitter, title },
  };
}

export default async function HomePage({ searchParams }: Props) {
  // Old catalogue pagination links (/?page=N) keep working: deeper pages live at /opportunities?page=N.
  const page = parsePage(searchParams);
  if (page > 1) permanentRedirect(`/opportunities?page=${page}`);

  const [open, all] = await Promise.all([
    // The API's default order is open first, nearest deadline first, so this is "closing soonest".
    fetchOpportunityList({ excludeType: "incubator", openOnly: true, page: 1, limit: PREVIEW_SIZE }).catch(() => null),
    // Only the count is needed, for the hero's "Search N scholarships".
    fetchOpportunityList({ excludeType: "incubator", page: 1, limit: 1 }).catch(() => null),
  ]);

  const closingSoon = (open?.opportunities ?? [])
    .filter((o) => o.deadline && new Date(o.deadline).getTime() > Date.now())
    .sort((x, y) => new Date(x.deadline!).getTime() - new Date(y.deadline!).getTime())
    .slice(0, 4);

  return (
    <>
      <JsonLd
        data={[
          organizationJsonLd(),
          websiteJsonLd(),
          ...(open ? [itemListJsonLd(open.opportunities.map((o) => ({ name: o.title, path: opportunityPath(o) })))] : []),
        ]}
      />
      <HomeHero closingSoon={closingSoon} total={all?.pagination.total} />
      <HomeBrowse initial={open} />
      <CvPlanPanel />
      <FourWays />
      <GraduatesBand />
    </>
  );
}
