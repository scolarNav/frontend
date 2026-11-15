"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { PlanId, PublicPlan } from "@/lib/types";

/**
 * The plans, shared by the public pricing page and the billing page. The API (GET /billing/plans) is the
 * source of truth for prices and limits; these are the fallbacks if that request fails, and match the
 * backend defaults in config/plans.ts (revised 2026-11-15: every paid plan is monthly).
 */
export const DEFAULT_PLANS: PublicPlan[] = [
  { id: "free", name: "Free", kind: "free", scholarships: 0, mentorMessages: 0, planTools: false, usd: { first: 0, recurring: 0 }, ngn: { first: 0, recurring: 0 } },
  { id: "single", name: "Single", kind: "monthly", scholarships: 1, mentorMessages: 30, planTools: false, usd: { first: 3, recurring: 3 }, ngn: { first: 3000, recurring: 3000 } },
  { id: "plus", name: "Plus", kind: "monthly", scholarships: 5, mentorMessages: 100, planTools: true, usd: { first: 6, recurring: 6 }, ngn: { first: 7500, recurring: 7500 } },
  { id: "max", name: "Max", kind: "monthly", scholarships: 15, mentorMessages: 250, planTools: true, usd: { first: 10, recurring: 10 }, ngn: { first: 15000, recurring: 15000 } },
];

/** Who each plan is for, in one line. */
export const PLAN_TAGLINE: Record<PlanId, string> = {
  free: "Find scholarships and check where you stand.",
  single: "One scholarship at a time, month to month.",
  plus: "For a serious season of applications.",
  max: "For applying widely, all year.",
};

export const FREE_FEATURES = [
  "Browse the full scholarship catalogue",
  "Country guides for 10+ destinations",
  "Save opportunities and track status",
  "CV upload and parsing",
  "Dashboard and deadline tracker",
  "Eligibility check on every scholarship",
];

/** What each paid plan includes, built from its limits. */
export function planFeatures(p: PublicPlan): string[] {
  if (p.id === "free") return FREE_FEATURES;
  const perScholarship = "Coaching, essay, document and reference reviews, and mock interviews";
  if (p.id === "single") {
    return [
      "Everything in Free",
      `${perScholarship} for one scholarship at a time`,
      `${p.mentorMessages} Mentor messages a month`,
      "Start the next scholarship when you submit this one",
      "Cancel or upgrade any time",
    ];
  }
  return [
    "Everything in Free",
    `${perScholarship} for up to ${p.scholarships} scholarships at a time`,
    `${p.mentorMessages} Mentor messages a month`,
    "My Roadmap: a dated plan for every scholarship",
    "For You: scholarships matched to your CV",
    "Readiness Score refreshes",
  ];
}

export function usePlans(): PublicPlan[] {
  const [plans, setPlans] = useState<PublicPlan[]>(DEFAULT_PLANS);
  useEffect(() => {
    api
      .get<{ plans?: PublicPlan[] }>("/billing/plans", { auth: false })
      .then((d) => (d.plans?.length ? setPlans(d.plans) : null))
      .catch(() => setPlans(DEFAULT_PLANS));
  }, []);
  return plans;
}

/** "₦10,000" or "$7". */
export function formatPlanMoney(amount: number, naira: boolean): string {
  return naira ? "₦" + amount.toLocaleString("en-NG") : "$" + amount.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

/** "₦10,000 first month, then ₦5,000 a month" / "₦15,000 a month" / "₦4,000 once". */
export function planPriceLine(p: PublicPlan, naira: boolean): { headline: string; detail: string } {
  const price = naira ? p.ngn : p.usd;
  if (p.kind === "free") return { headline: formatPlanMoney(0, naira), detail: "Free forever. No card needed." };
  if (price.first !== price.recurring) {
    return { headline: formatPlanMoney(price.first, naira), detail: `first month, then ${formatPlanMoney(price.recurring, naira)} a month` };
  }
  return { headline: formatPlanMoney(price.recurring, naira), detail: "a month" };
}

// Kept for older imports.
export const PRO_FEATURES = planFeatures(DEFAULT_PLANS[2]);
export const DEFAULT_PRICES = { naira: { firstMonth: 10000, recurring: 5000 }, usd: { firstMonth: 7, recurring: 5 } };
export function useProPrices() {
  const plans = usePlans();
  const plus = plans.find((p) => p.id === "plus") ?? DEFAULT_PLANS[2];
  return { naira: { firstMonth: plus.ngn.first, recurring: plus.ngn.recurring }, usd: { firstMonth: plus.usd.first, recurring: plus.usd.recurring } };
}
