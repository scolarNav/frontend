import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Pricing",
  description:
    "Start free. Pay once for one scholarship, or choose Plus or Max to get coaching, reviews, roadmaps and mock interviews for several scholarships at a time.",
  path: "/pricing",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
