"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { paymentGateway } from "@/lib/countries";
import { formatPlanMoney, usePlans } from "@/lib/plans";

type Feature = "coaching" | "essays" | "recommendations" | "roadmap" | "interview" | "mentor" | "reference_letters" | "application_documents" | "breakdown";

interface Props {
  feature: Feature;
  /** The scholarship on screen: the plan bought from here starts on it. */
  opportunityId?: string;
}

/** Features used on one scholarship: every paid plan unlocks them (Single for one scholarship at a time). */
const PER_SCHOLARSHIP = new Set<Feature>(["coaching", "essays", "reference_letters", "application_documents", "interview"]);
/** Plan-wide tools: Plus and Max only. */
const PLAN_TOOLS = new Set<Feature>(["roadmap", "recommendations"]);

const COPY: Record<Feature, { heading: string; body: string }> = {
  coaching: {
    heading: "Get coaching for this scholarship",
    body: "Coaching tailored to your CV and this scholarship's real requirements: what the committee looks for, your gaps, and how to close them.",
  },
  essays: {
    heading: "Get your essays reviewed",
    body: "Submit drafts and get line-by-line feedback against your CV and this scholarship's criteria.",
  },
  recommendations: {
    heading: "See the scholarships you fit best",
    body: "Every opportunity sorted by how well your profile fits the criteria, so you spend your time on applications you can win.",
  },
  roadmap: {
    heading: "Get a dated plan for every scholarship",
    body: "A week-by-week plan for each saved scholarship, counted from today, with email reminders and calendar sync.",
  },
  interview: {
    heading: "Practise your interview",
    body: "Practise the questions panels ask for this scholarship, and see why they ask each one and what strong answers look like.",
  },
  mentor: {
    heading: "Talk to your Mentor",
    body: "Ask about any scholarship, application or study destination, with answers based on your actual profile.",
  },
  reference_letters: {
    heading: "Get your reference letters reviewed",
    body: "Upload your referees' letters for review and get an improved draft to share with them, written to answer every form question.",
  },
  breakdown: {
    heading: "Generate this breakdown",
    body: "A summary of what a strong applicant for this scholarship looks like. Once a breakdown exists, everyone can read it.",
  },
  application_documents: {
    heading: "Get your documents reviewed",
    body: "Upload your required documents for review and get improved drafts aligned with this scholarship's criteria.",
  },
};

export default function UpgradePrompt({ feature, opportunityId }: Props) {
  const { user } = useAuth();
  const plans = usePlans();
  const { heading, body } = COPY[feature];
  const naira = paymentGateway(user, null) === "paystack";
  const single = plans.find((p) => p.id === "single");
  const plus = plans.find((p) => p.id === "plus");
  const offerSingle = PER_SCHOLARSHIP.has(feature) && !!opportunityId;

  const which = PLAN_TOOLS.has(feature) ? "Included in Plus and Max." : "Included in every paid plan.";

  return (
    <section className="mt-6 rounded-3xl bg-white p-6 sm:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-lilac text-plum">
          <Lock size={20} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="eyebrow">{which}</p>
          <h2 className="mt-1 font-hero text-xl font-bold text-ink">{heading}</h2>
          <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-soft">
            {body}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            {offerSingle && single ? (
              <>
                <Link href={`/billing?for=${opportunityId}`} className="btn-brand rounded-xl">
                  Start for {formatPlanMoney(naira ? single.ngn.recurring : single.usd.recurring, naira)} a month
                </Link>
                <Link href="/billing" className="btn-secondary">See all plans</Link>
              </>
            ) : (
              <Link href="/billing" className="btn-brand rounded-xl">See plans</Link>
            )}
          </div>
          {offerSingle && (
            <p className="mt-3 text-sm text-slate">Single covers this scholarship, one at a time, month to month. Cancel or upgrade any time. Plus covers up to {plus?.scholarships ?? 5} at a time.</p>
          )}
        </div>
      </div>
    </section>
  );
}
