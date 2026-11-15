import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Scholarship Coaches: Verified Winners and Panel Members",
  description:
    "Book a session with someone who won the scholarship you want, or sat on its selection panel. Every winner's award is checked by ScolarNav. See ratings and reviews from other applicants.",
  path: "/coaches",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
