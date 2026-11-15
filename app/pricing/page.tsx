"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { paymentGateway, COUNTRIES, STRIPE_ENABLED } from "@/lib/countries";
import { readGeoCountry } from "@/lib/geo";
import { Skeleton } from "@/components/ui/Skeleton";
import { ClockBoltIcon, StairsUpIcon, TrendingUpIcon } from "@/components/ui/TablerIcons";
import Envelope from "@/components/Envelope";
import { PLAN_TAGLINE, formatPlanMoney, planFeatures, planPriceLine, usePlans } from "@/lib/plans";

/**
 * Public pricing page for visitors. Signed-in people manage their plan at /billing, so they are sent there.
 */
export default function PricingPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const plans = usePlans();

  useEffect(() => {
    if (user) router.replace("/billing");
  }, [user, router]);

  // Where the visitor is browsing from (set by middleware), so visitors in Nigeria see naira before signing up.
  const [geoCountry, setGeoCountry] = useState<string | null>(null);
  useEffect(() => setGeoCountry(readGeoCountry()), []);
  const naira = paymentGateway(user, geoCountry) === "paystack";
  const countryName = COUNTRIES.find((c) => c.code === (user?.country || geoCountry || ""))?.name;
  const single = plans.find((p) => p.id === "single")!;
  const plus = plans.find((p) => p.id === "plus")!;
  const max = plans.find((p) => p.id === "max")!;
  const m = (n: number) => formatPlanMoney(n, naira);

  const faqs = [
    {
      q: "Which plan should I choose?",
      a: `Single if you are focused on one scholarship: ${m(naira ? single.ngn.recurring : single.usd.recurring)} a month, and when you submit it you can start the next. Plus if you are applying to a handful this season: up to ${plus.scholarships} at a time. Max if you apply widely: up to ${max.scholarships} at a time. Every plan is monthly; cancel any time.`,
    },
    {
      q: "What does \"scholarships at a time\" mean?",
      a: `A scholarship takes a place on your plan the first time you use coaching or a review on it. The place frees up when you mark it submitted, when its deadline passes, or when you say you are finished with it. So on Plus you can work through many more than ${plus.scholarships} scholarships in a year, ${plus.scholarships} at once.`,
    },
    {
      q: "Is there a limit on how much I can use?",
      a: `Each plan has a Mentor message allowance (${single.mentorMessages} in Single, ${plus.mentorMessages} a month in Plus, ${max.mentorMessages} in Max) and a fair-use AI allowance that covers normal heavy use. You can see what you have used on your billing page. Coaching you already have stays readable.`,
    },
    {
      q: "Can I change plan later?",
      a: "Yes. Moving to a bigger plan starts straight away. Moving to a smaller one starts when the month you paid for ends. Many people start on Single and move to Plus when they add more scholarships.",
    },
    {
      q: "Can ScolarNav guarantee I win a scholarship?",
      a: "No. Any platform that claims otherwise should be treated with suspicion. Committees make final decisions on their own criteria. ScolarNav helps you understand those criteria, close the gaps in your profile, and submit the strongest application you can.",
    },
    {
      q: "How does billing work?",
      a: `${STRIPE_ENABLED ? "In Nigeria and other supported African countries you pay in naira through Paystack; elsewhere in US dollars through Stripe." : "You pay by card in naira through Paystack. If your card was issued outside Nigeria, your bank converts the amount."} Every plan renews monthly from the card you paid with (Plus is ${m(naira ? plus.ngn.recurring : plus.usd.recurring)} a month). Cancel any time and keep your plan until the end of the period you paid for.`,
    },
  ];

  const planCard = "flex flex-col rounded-2xl bg-white p-6 text-ink shadow-overlay";

  const hero = (body: React.ReactNode) => (
    <section className="overflow-hidden bg-plum text-white">
      <div className="mx-auto w-full max-w-6xl px-4 pb-20 pt-14 sm:px-6 sm:pb-24 sm:pt-20">
        <div className="mx-auto max-w-2xl text-center font-hero">
          <h1 className="text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl">
            Pay for the help
            <br />
            <span className="text-brand">you actually need.</span>
          </h1>
          <p className="mx-auto mt-5 text-base leading-relaxed text-white/85 sm:text-lg">
            One scholarship or fifteen at once. ScolarNav doesn&apos;t decide who wins; committees do. We help you show up as the strongest version of yourself on paper.
          </p>
        </div>
        {body}
      </div>
    </section>
  );

  if (authLoading || geoCountry === null || user) {
    return hero(
      <div className="mt-12 grid gap-6 md:grid-cols-2 xl:grid-cols-4" role="status" aria-label="Loading plans">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} aria-hidden="true" className={`${planCard} space-y-4`}>
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-10 w-24" />
            <div className="space-y-3 pt-4">{[0, 1, 2, 3].map((j) => <Skeleton key={j} className="h-4 w-full" />)}</div>
            <Skeleton className="h-11 w-full" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <>
      {hero(
        <>
          {countryName && (
            <p className="mt-8 text-center text-sm text-white/70">
              Prices in {naira ? "naira, paid through Paystack" : "US dollars, paid through Stripe"} · {countryName}
            </p>
          )}
          <ul className="mt-10 grid items-stretch gap-6 md:grid-cols-2 xl:grid-cols-4">
            {plans.map((p) => {
              const price = planPriceLine(p, naira);
              const featured = p.id === "plus";
              return (
                <li key={p.id} className={`${planCard} ${featured ? "ring-4 ring-brand" : ""}`}>
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-hero text-lg font-bold text-ink">{p.name}</h2>
                    {featured && <span className="rounded-full bg-brand px-2.5 py-0.5 text-xs font-bold text-white">Most chosen</span>}
                  </div>
                  <p className="mt-1 min-h-10 text-sm text-slate">{PLAN_TAGLINE[p.id]}</p>
                  <p className="mt-4">
                    <span className="font-hero text-4xl font-bold tabular-nums text-ink">{price.headline}</span>
                  </p>
                  <p className="mt-1 text-sm text-slate">{price.detail}</p>
                  <div className="my-5 border-t border-rule" />
                  <ul className="flex-1 space-y-3">
                    {planFeatures(p).map((f) => (
                      <li key={f} className="flex gap-2.5 text-sm leading-relaxed text-ink-soft">
                        <Check size={16} className="mt-0.5 shrink-0 text-ok" aria-hidden="true" />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={p.id === "free" ? "/register" : `/register?next=${encodeURIComponent("/billing")}`}
                    className={`${p.id === "free" ? "btn-secondary" : "btn-brand"} btn-block mt-6 rounded-xl`}
                  >
                    {p.id === "free" ? "Start free" : `Get ${p.name}`}
                  </Link>
                </li>
              );
            })}
          </ul>
          <p className="mt-6 text-center text-sm text-white/70">Every plan is monthly. Cancel or change plan any time. Fair use applies to AI features.</p>
        </>
      )}

      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        {/* What the product does, and what it does not promise */}
        <section className="mt-20 sm:mt-24" aria-labelledby="does-heading">
          <h2 id="does-heading" className="max-w-3xl font-hero text-3xl font-bold leading-tight tracking-tight text-ink sm:text-5xl">
            Committees decide. <span className="text-brand">You decide how ready you are.</span>
          </h2>
          <ul className="mt-10 grid gap-4 md:grid-cols-3">
            {[
              { Icon: StairsUpIcon, label: "Closes gaps", desc: "Shows you exactly what strong applicants have that you do not have yet." },
              { Icon: ClockBoltIcon, label: "Saves time", desc: "Surfaces opportunities you are actually competitive for, not just broadly eligible." },
              { Icon: TrendingUpIcon, label: "Builds strength", desc: "Helps you prepare, practise, and write at your best before you submit." },
            ].map(({ Icon, label, desc }) => (
              <li key={label} className="rounded-2xl bg-lilac p-6">
                <Icon size={36} className="text-ink" />
                <h3 className="mt-5 font-hero text-lg font-semibold text-ink">{label}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{desc}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* FAQ */}
        <section className="mt-20 border-t border-rule pt-16 sm:mt-24" aria-labelledby="faq-heading">
          <h2 id="faq-heading" className="font-hero text-3xl font-bold tracking-tight text-ink sm:text-4xl">Common questions</h2>
          <div className="mt-8 max-w-3xl">
            {faqs.map(({ q, a }, i) => (
              <details key={q} open={i === 0} className="group border-b border-rule">
                <summary className="flex min-h-touch cursor-pointer list-none items-center gap-4 py-5 font-hero text-base text-ink sm:text-lg">
                  <Plus size={20} className="shrink-0 text-slate transition-transform duration-200 group-open:rotate-45" aria-hidden="true" />
                  {q}
                </summary>
                <p className="max-w-2xl pb-6 pl-9 text-sm leading-relaxed text-ink-soft">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <p className="mt-12 text-center text-sm text-slate">Secure payments · Cancel any time · No hidden fees</p>
      </div>
      <Envelope />
    </>
  );
}
