"use client";

import Link from "next/link";
import HeroDeadlineCards from "@/components/HeroDeadlineCards";
import { useAuth } from "@/lib/auth-context";
import type { Opportunity } from "@/lib/types";

/**
 * Home page hero, shown to everyone. Rendered on the server so the h1 is in the HTML crawlers see. Signed-in
 * people get a button back to their portal instead of "Get started"; the rest of the hero is the same.
 */
export default function HomeHero({ closingSoon, total }: { closingSoon: Opportunity[]; total?: number }) {
  const { user } = useAuth();
  const portal = user ? (user.isCoach ? { href: "/coaches/dashboard", label: "Go to your coach portal" } : { href: "/dashboard", label: "Go to your dashboard" }) : null;

  return (
    <section className="overflow-hidden rounded-b-3xl bg-plum bg-gradient-to-b from-plum to-[#231924] text-white">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-2 lg:py-24">
        <div className="max-w-xl font-hero">
          <h1 className="font-hero text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl">
            Study abroad
            <br />
            <span className="text-brand">Without the guesswork.</span>
          </h1>
          <p className="mt-6 text-base leading-relaxed text-white/85 sm:text-lg">
            Search {total ? `${total.toLocaleString("en-GB")} ` : ""}scholarships, fellowships and programs abroad. Upload your CV and get a plan for the ones you can win.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            {portal ? (
              <Link href={portal.href} className="btn-brand focus-visible:outline-white">{portal.label}</Link>
            ) : (
              <Link href="/register" className="btn-brand focus-visible:outline-white">Get started</Link>
            )}
            <Link href="/cv" className="btn-outline-light focus-visible:outline-white">Upload your CV</Link>
          </div>
          {!user && <p className="mt-4 text-sm text-white/70">Free to start. No credit card required.</p>}
        </div>

        {/* Under the text on phones and tablets, in the right column from lg up. */}
        {closingSoon.some((o) => o.deadline) && (
          <div className="relative flex justify-center font-hero">
            {/* Soft brand light behind the cards. The section clips it with overflow-hidden. */}
            <div aria-hidden="true" className="pointer-events-none absolute -inset-16 bg-brand-glow" />
            <HeroDeadlineCards opportunities={closingSoon} />
          </div>
        )}
      </div>
    </section>
  );
}
