import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import CatalogueExplorer, { type CatalogueView } from "@/components/CatalogueExplorer";
import { BrowseLinks } from "@/components/OpportunityListing";
import { JsonLd, breadcrumbJsonLd, itemListJsonLd } from "@/lib/jsonld";
import { parsePage } from "@/lib/listing-route";
import { fetchOpportunityList, PAGE_SIZE } from "@/lib/opportunities";
import { opportunityPath } from "@/lib/paths";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

type Props = { searchParams: { page?: string; view?: string; q?: string; level?: string } };

export const metadata: Metadata = pageMetadata({
  title: "Discover Scholarships and Opportunities",
  description:
    "Search every scholarship, fellowship, study program and immigration pathway on ScolarNav, filter by level, field and country, and see matches ranked against your CV.",
  path: "/discover",
});

/**
 * The full catalogue: page 1 here, pages 2+ at /opportunities?page=N (crawlable pagination with a real
 * self-canonical). ?view=for-you opens the CV-ranked tab; ?q= and ?level= carry a search from the home page.
 */
export default async function DiscoverPage({ searchParams }: Props) {
  const page = parsePage(searchParams);
  if (page > 1) permanentRedirect(`/opportunities?page=${page}`);

  const view: CatalogueView = searchParams.view === "for-you" ? "for-you" : "catalogue";
  const q = typeof searchParams.q === "string" ? searchParams.q.slice(0, 120) : "";
  const level = typeof searchParams.level === "string" ? searchParams.level : "";
  const data = await fetchOpportunityList({ excludeType: "incubator", page: 1, limit: PAGE_SIZE }).catch(() => null);

  return (
    <>
      <JsonLd
        data={[
          breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Discover", path: "/discover" }]),
          ...(data ? [itemListJsonLd(data.opportunities.map((o) => ({ name: o.title, path: opportunityPath(o) })))] : []),
        ]}
      />
      <CatalogueExplorer initial={data} initialView={view} initialQuery={q} initialLevel={level} />
      <BrowseLinks className="mx-auto max-w-6xl px-4 sm:px-6 mt-14" />
    </>
  );
}
