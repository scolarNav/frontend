"use client";

import Image from "next/image";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { BadgeCheck, CalendarCheck, Check, Compass, FileText, Wallet } from "lucide-react";

const HOW_IT_WORKS = [
  {
    title: "Send your award proof",
    body: "The award email or letter you received. For older awards, a photo or scan with a public link that backs it up. We delete the file once we decide.",
  },
  {
    title: "Fill in your profile",
    body: "Straight after, with no waiting: your bio, your fee and the scholarships you can help with. About 10 minutes. We review your award and profile together.",
  },
  {
    title: "Go live",
    body: "Your profile appears in the coach directory and on the scholarship pages, with a verified winner badge. Students book you directly.",
  },
  {
    title: "Get paid",
    body: "You set your rate and students pay exactly that. ScolarNav keeps a 20% platform fee from it and you receive the rest. Payment is released once you confirm each session.",
  },
];

const WHO_QUALIFIES = [
  {
    label: "Scholarship alumni",
    desc: "You won the scholarship you want to coach for, in any year, including before ScolarNav existed. You prove it with the award email, letter or certificate.",
  },
  {
    label: "Selection panel members",
    desc: "You sit or have sat on the review committee for a scholarship in our catalogue. Panel members join by invitation: email coaches@scolarnav.com.",
  },
];

const WHAT_YOU_DO = [
  {
    Icon: Compass,
    title: "Strategy coaching",
    desc: "Help applicants understand what the committee is really looking for, close gaps in their profile, and plan their timeline.",
  },
  {
    Icon: FileText,
    title: "Essay & document review",
    desc: "Read drafts, give structured feedback, and help applicants present themselves at their strongest.",
  },
];

const TRUST = [
  { Icon: BadgeCheck, value: "Verified only", label: "Every winner's award is checked by ScolarNav" },
  { Icon: Wallet, value: "You set the rate", label: "Charge what your time is worth." },
  { Icon: CalendarCheck, value: "Zero admin", label: "Bookings, reminders and payment handled by the platform" },
];

const H2 = "font-hero text-3xl font-bold tracking-tight text-ink sm:text-4xl";

export default function CoachLandingPage() {
  const { user } = useAuth();
  const applyHref = user ? "/coaches/apply" : "/register?next=/coaches/apply";

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-plum bg-gradient-to-b from-plum to-[#231924] text-white">
        <Image
          src="/assets/Group 17.png"
          alt=""
          aria-hidden="true"
          width={562}
          height={689}
          priority
          className="pointer-events-none absolute inset-y-0 right-0 hidden h-full w-auto md:block"
        />
        <div className="relative mx-auto w-full max-w-6xl px-4 pb-28 pt-14 font-hero sm:px-6 sm:pb-32 sm:pt-20">
          <p className="text-sm text-white/75">Coach on ScolarNav</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl">
            You got the scholarship.
            <br />
            <span className="text-brand">Help the next person get it too.</span>
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-white/85 sm:text-lg">
            ScolarNav connects scholarship alumni and panel members with serious applicants who need real guidance, not generic advice. You set your rate, choose your availability, and we handle the rest.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link href={applyHref} className="btn-brand focus-visible:outline-white">Apply to coach</Link>
            <Link href="/coaches" className="btn-outline-light focus-visible:outline-white">See our coaches</Link>
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6">
        {/* Trust cards, overlapping the hero */}
        <ul className="relative z-10 -mt-16 grid gap-4 sm:grid-cols-3">
          {TRUST.map(({ Icon, value, label }) => (
            <li key={value} className="rounded-2xl bg-white p-6 shadow-raised ring-1 ring-rule">
              <Icon size={22} className="text-plum" aria-hidden="true" />
              <p className="mt-3 font-hero text-lg font-bold text-ink">{value}</p>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">{label}</p>
            </li>
          ))}
        </ul>

        {/* Who qualifies */}
        <section className="mt-20 sm:mt-24" aria-labelledby="who-heading">
          <h2 id="who-heading" className={H2}>Who can apply</h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2">
            {WHO_QUALIFIES.map(({ label, desc }) => (
              <li key={label} className="flex gap-4 rounded-2xl bg-lilac p-6">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white">
                  <Check size={16} className="text-ok" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-hero text-lg font-semibold text-ink">{label}</p>
                  <p className="mt-1 text-sm leading-relaxed text-ink-soft">{desc}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-slate">We check every award before a profile goes live. Self-reported awards, screenshots and photos are not accepted.</p>
        </section>

        {/* What coaches do */}
        <section className="mt-20 sm:mt-24" aria-labelledby="sessions-heading">
          <h2 id="sessions-heading" className={H2}>What sessions look like</h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2">
            {WHAT_YOU_DO.map(({ Icon, title, desc }) => (
              <li key={title} className="rounded-2xl bg-lilac p-6">
                <Icon size={28} className="text-ink" aria-hidden="true" />
                <p className="mt-4 font-hero text-lg font-semibold text-ink">{title}</p>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">{desc}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* How it works */}
        <section className="mt-20 scroll-mt-24 sm:mt-24" id="how-it-works" aria-labelledby="how-heading">
          <h2 id="how-heading" className={H2}>How it works</h2>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS.map(({ title, body }, i) => (
              <li key={title} className="rounded-2xl bg-lilac p-6">
                <span aria-hidden="true" className="font-hero text-3xl font-bold leading-none text-brand-deep">{i + 1}</span>
                <p className="mt-4 font-hero text-base font-semibold text-ink">{title}</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Earnings */}
        <section className="mt-20 rounded-3xl bg-plum p-6 text-white sm:mt-24 sm:p-10" aria-labelledby="earn-heading">
          <h2 id="earn-heading" className="font-hero text-2xl font-bold sm:text-3xl">Your earnings</h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-base">
            You set your session fee in USD and the student pays exactly that. ScolarNav keeps a platform fee (currently 20%) from each session, and you receive the rest.
          </p>
          <dl className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              { label: "You charge", value: "$150" },
              { label: "The student pays", value: "$150" },
              { label: "You receive", value: "$120" },
            ].map(({ label, value }) => (
              <div key={label} className="flex flex-col-reverse rounded-2xl bg-white/10 p-5">
                <dt className="mt-1 text-sm text-white/75">{label}</dt>
                <dd className="font-hero text-4xl font-bold text-white">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 border-t border-white/15 pt-5 text-sm text-white/75">
            Payment is released once you mark a session as completed. We support international payouts, with details confirmed during onboarding.
          </p>
        </section>

        {/* CTA */}
        <section className="mt-20 flex flex-col gap-6 rounded-3xl bg-lilac p-8 ring-1 ring-rule-strong sm:mt-24 sm:p-12 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <h2 className={H2}>Ready to coach?</h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-soft sm:text-base">
              Start with your award proof: the original email is strongest, the letter works, and for older awards a photo or scan with a public link. Then fill in your profile straight away.
            </p>
            <p className="mt-4 text-sm text-ink-soft">
              Questions? Email us at{" "}
              <a href="mailto:coaches@scolarnav.com" className="font-semibold text-plum underline underline-offset-2">
                coaches@scolarnav.com
              </a>
            </p>
          </div>
          <Link href={applyHref} className="btn-brand shrink-0 self-start lg:self-center">Start my application</Link>
        </section>
      </div>
    </>
  );
}
