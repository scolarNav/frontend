import type { Entitlements } from "@/lib/types";

/**
 * Plan checks for the interface. The API decides; these only choose what to show. See lib/plans.ts for the
 * plan list and the backend's services/entitlements.ts for the rules.
 */
type WithEntitlements = { entitlements?: Entitlements | null } | null | undefined;

/** Any paid plan (Single, Plus, Max). */
export function hasAiAccess(user: WithEntitlements): boolean {
  return !!user?.entitlements?.paid;
}

/** Roadmap, For You matches, readiness refresh: Plus and Max. */
export function hasPlanTools(user: WithEntitlements): boolean {
  return !!user?.entitlements?.planTools;
}

/**
 * Whether AI tools can be used on this scholarship: any paid plan. The API also checks how many scholarships the
 * plan allows at once (1 on Single, 5 on Plus, 15 on Max) and explains when the plan is full.
 */
export function canUseScholarship(user: WithEntitlements, _opportunityId: string): boolean {
  return !!user?.entitlements?.paid;
}

/** "Plus plan", "Free plan". */
export function planLabel(user: WithEntitlements): string {
  return `${user?.entitlements?.planName ?? "Free"} plan`;
}
