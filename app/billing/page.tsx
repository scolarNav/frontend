"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, CreditCard, Receipt } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { paymentGateway, COUNTRIES, STRIPE_ENABLED } from "@/lib/countries";
import { PLAN_TAGLINE, formatPlanMoney, planFeatures, planPriceLine, usePlans } from "@/lib/plans";
import { siteConfig } from "@/lib/site";
import type { Entitlements, Opportunity, PlanId, PublicPlan } from "@/lib/types";
import { SkeletonPage } from "@/components/ui/Skeleton";
import { Alert } from "@/components/ui/States";

interface PaymentRecord {
  gateway: "stripe" | "paystack" | "manual";
  amountLocal: number;
  currency: string;
  paidAt: string;
  description: string;
  reference?: string;
}

const CARD = "rounded-3xl bg-white p-6 sm:p-8";
const longDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** Gateways report amounts in the smallest unit (kobo, cents). */
function money(amountMinor: number, currency: string) {
  const code = currency.toUpperCase();
  const amount = amountMinor / 100;
  try {
    return new Intl.NumberFormat(code === "NGN" ? "en-NG" : "en-US", { style: "currency", currency: code, maximumFractionDigits: 2 }).format(amount);
  } catch {
    return `${amount.toLocaleString()} ${code}`;
  }
}

/** A usage bar. percent: used is already a percentage, shown as "41%" rather than "41 of 100". */
function Meter({ label, used, max, note, percent }: { label: string; used: number; max: number; note?: string; percent?: boolean }) {
  const pct = max ? Math.min(100, Math.round((used / max) * 100)) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm text-slate">{label}</p>
        <p className="text-sm font-semibold tabular-nums text-ink">{percent ? `${pct}%` : `${used} of ${max}`}</p>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-lilac" role="progressbar" aria-label={label} aria-valuenow={used} aria-valuemin={0} aria-valuemax={max}>
        <div className={`h-full rounded-full ${pct >= 100 ? "bg-danger" : "bg-plum"}`} style={{ width: `${pct}%` }} />
      </div>
      {note && <p className="mt-1.5 text-sm text-slate">{note}</p>}
    </div>
  );
}

function Billing() {
  const { user, loading: authLoading, refreshUser } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const forOpportunity = params.get("for");
  const plans = usePlans();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [ent, setEnt] = useState<Entitlements | null>(null);
  const [forTitle, setForTitle] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) router.push(`/login?next=${encodeURIComponent(`/billing${forOpportunity ? `?for=${forOpportunity}` : ""}`)}`);
  }, [authLoading, user, router, forOpportunity]);

  const loadSummary = useCallback(() => {
    api.get<{ entitlements: Entitlements }>("/billing/summary").then((d) => setEnt(d.entitlements)).catch(() => {});
  }, []);
  useEffect(() => {
    if (user) {
      setEnt(user.entitlements ?? null);
      loadSummary();
    }
  }, [user, loadSummary]);

  // Back from a successful checkout: the webhook can land a moment after the redirect.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("upgraded")) {
      setNotice("Payment received. Your plan is switching on; this page updates in a moment.");
      const refresh = () => refreshUser().then(loadSummary).catch(() => {});
      refresh();
      const t1 = setTimeout(refresh, 3000);
      const t2 = setTimeout(refresh, 8000);
      return () => { clearTimeout(t1); clearTimeout(t2); };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Bought from a scholarship's page: name it, and start the plan on it.
  useEffect(() => {
    if (!forOpportunity) return;
    api
      .get<{ opportunities: Opportunity[] }>(`/opportunities/batch?ids=${forOpportunity}`)
      .then((d) => setForTitle(d.opportunities?.[0]?.title ?? null))
      .catch(() => {});
  }, [forOpportunity]);

  const plan = ent?.plan ?? "free";
  const sub = user?.subscription;
  // A plan granted by an admin: no card, nothing renews; subscribing replaces it.
  const complimentary = !!ent?.complimentary;
  // Where a new payment goes: Paystack for everyone while Stripe is off (lib/countries STRIPE_ENABLED).
  const checkoutGateway = user ? paymentGateway(user, null) : "paystack";
  // Where an existing paid subscription is managed.
  const gateway: "paystack" | "stripe" = STRIPE_ENABLED && sub?.gateway === "stripe" ? "stripe" : sub?.gateway === "paystack" || !STRIPE_ENABLED ? "paystack" : checkoutGateway;
  const naira = complimentary || plan === "free" ? checkoutGateway === "paystack" : gateway === "paystack";
  const current = plans.find((p) => p.id === plan);
  const history = useMemo(
    () => [...(((user as unknown as { paymentHistory?: PaymentRecord[] })?.paymentHistory) ?? [])].sort((a, b) => +new Date(b.paidAt) - +new Date(a.paidAt)),
    [user]
  );

  if (authLoading || !user) return <SkeletonPage variant="detail" />;

  const pastDue = sub?.status === "past_due" && ent?.recurring;
  const periodEnd = sub?.currentPeriodEnd ? longDate(sub.currentPeriodEnd) : null;
  const countryName = COUNTRIES.find((c) => c.code === user.country)?.name;

  async function post<T>(path: string, body: object, key: string): Promise<T | null> {
    setBusy(key);
    setError(null);
    try {
      return await api.post<T>(path, body);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function buy(target: PlanId) {
    const r = await post<{ url: string }>(checkoutGateway === "paystack" ? "/billing/paystack/checkout" : "/billing/checkout", { plan: target, ...(forOpportunity && { opportunityId: forOpportunity }) }, `buy-${target}`);
    if (r?.url) window.location.href = r.url;
  }

  async function change(target: "single" | "plus" | "max") {
    const r = await post<{ status: string; url?: string }>("/billing/change", { plan: target }, `change-${target}`);
    if (!r) return;
    if (r.url) { window.location.href = r.url; return; }
    const name = plans.find((p) => p.id === target)?.name ?? target;
    if (r.status === "processing") setNotice(`We're charging your card for ${name}. This page updates in a moment.`);
    if (r.status === "upgraded") setNotice(`You're on ${name} now.`);
    if (r.status === "scheduled") setNotice(`You'll move to ${name} on ${periodEnd ?? "your next renewal"}. You keep ${current?.name ?? "your plan"} until then.`);
    if (r.status === "kept") setNotice(`You're staying on ${name}.`);
    const refresh = () => refreshUser().then(loadSummary).catch(() => {});
    refresh();
    setTimeout(refresh, 4000);
  }

  async function manage() {
    const r = await post<{ url: string }>(gateway === "stripe" ? "/billing/portal" : "/billing/paystack/manage", {}, "manage");
    if (r?.url) window.location.href = r.url;
  }

  async function cancelPaystack() {
    if (!window.confirm(`Cancel your ${current?.name ?? ""} plan? You keep it until ${periodEnd ?? "the end of the period you paid for"}, and you won't be charged again.`)) return;
    const r = await post("/billing/paystack/cancel", {}, "cancel");
    if (r) await refreshUser();
  }

  async function release(opportunityId: string, title: string) {
    if (!window.confirm(`Stop working on ${title}? This frees its slot for another scholarship. Your coaching and drafts stay saved.`)) return;
    const r = await post<{ entitlements: Entitlements }>(`/billing/scholarships/${opportunityId}/release`, {}, `release-${opportunityId}`);
    if (r?.entitlements) setEnt(r.entitlements);
  }

  const status = plan === "free"
    ? { label: "Free", tone: "bg-lilac text-plum" }
    : complimentary
      ? { label: "Complimentary", tone: "bg-ok-soft text-ok" }
    : pastDue
      ? { label: "Payment failed", tone: "bg-danger-soft text-danger" }
      : sub?.cancelAtPeriodEnd
        ? { label: "Ends at period end", tone: "bg-warn-soft text-warn" }
        : { label: "Active", tone: "bg-ok-soft text-ok" };

  // Which plans to offer, and the button on each: bigger plans upgrade now, smaller ones switch at period end.
  const rank = (id: PlanId) => ["free", "single", "plus", "max"].indexOf(id);
  const offer = (p: PublicPlan): { label: string; onClick?: () => void; disabled?: boolean; note?: string } | null => {
    if (p.id === "free") return null;
    // A complimentary plan has nothing to change: any plan is a new subscription, paid now, that replaces it.
    if (complimentary) {
      if (p.id === plan) return { label: `Your plan until ${periodEnd ?? "it ends"}`, disabled: true };
      return { label: `Subscribe to ${p.name}`, onClick: () => buy(p.id), note: "Starts today and replaces your complimentary plan." };
    }
    const scheduled = ent?.scheduledPlan;
    if (p.id === plan) {
      if (scheduled) {
        return gateway === "stripe" ? { label: `Keep ${p.name}`, onClick: () => change(p.id as "single" | "plus" | "max") } : { label: `Your plan until ${periodEnd ?? "renewal"}`, disabled: true };
      }
      return { label: "Your plan", disabled: true };
    }
    if (plan === "free") return { label: `Get ${p.name}`, onClick: () => buy(p.id) };
    const target = p.id as "single" | "plus" | "max";
    if (rank(p.id) > rank(plan)) {
      return { label: `Upgrade to ${p.name}`, onClick: () => change(target), note: naira ? "Charged now on your saved card. Your month starts again today." : "You pay the difference for the rest of this month." };
    }
    if (scheduled === p.id) return { label: `Moving to ${p.name} on ${periodEnd ?? "renewal"}`, disabled: true };
    return { label: `Switch to ${p.name}`, onClick: () => change(target), note: `Starts when your current month ends${periodEnd ? ` on ${periodEnd}` : ""}.` };
  };
  const offered = plans.filter((p) => offer(p));

  return (
    <div className="light-fields min-h-screen bg-lilac px-4 py-10 sm:px-8 sm:py-16">
      <div className="mx-auto max-w-5xl">
        <header className="font-hero">
          <p className="text-base text-ink-soft">Account</p>
          <h1 className="mt-1 text-4xl font-bold leading-none tracking-tight text-ink sm:text-6xl">Plan and billing</h1>
        </header>

        <div className="mt-8 space-y-6">
          {notice && <Alert variant="ok">{notice}</Alert>}
          {error && <Alert variant="danger">{error}</Alert>}
          {pastDue && <Alert variant="danger">Your last payment didn&apos;t go through. Update your card to keep your plan. We retry for a few days first.</Alert>}
          {ent?.scheduledPlan && ent.scheduledAt && <Alert variant="info">You&apos;re moving to {plans.find((p) => p.id === ent.scheduledPlan)?.name} on {longDate(ent.scheduledAt)}.</Alert>}
          {forTitle && plan === "free" && <Alert variant="info">Choose a plan to start on {forTitle}. It takes your plan&apos;s first scholarship place.</Alert>}

          {/* Current plan */}
          <section className={CARD} aria-labelledby="plan-heading">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-sm text-slate">Your plan</p>
                <h2 id="plan-heading" className="mt-1 font-hero text-3xl font-bold text-ink">{current?.name ?? "Free"}</h2>
                <p className="mt-1 text-sm text-ink-soft">{PLAN_TAGLINE[plan]}</p>
              </div>
              <span className={`rounded-full px-3 py-1 text-sm font-semibold ${status.tone}`}>{status.label}</span>
            </div>

            {plan !== "free" && ent && (
              <>
                <dl className="mt-6 grid gap-5 sm:grid-cols-3">
                  <div>
                    <dt className="text-sm text-slate">Price</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums text-ink">{complimentary ? "Complimentary" : `${current ? formatPlanMoney(naira ? current.ngn.recurring : current.usd.recurring, naira) : ""} a month`}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-slate">{complimentary || sub?.cancelAtPeriodEnd ? "Ends on" : "Next payment"}</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums text-ink">{periodEnd ?? "After your first month"}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-slate">{complimentary ? "Given by" : "Paid with"}</dt>
                    <dd className="mt-0.5 font-semibold text-ink">{complimentary ? "ScolarNav, no card needed" : `${gateway === "paystack" ? "Card via Paystack" : "Card via Stripe"}${countryName ? ` · ${countryName}` : ""}`}</dd>
                  </div>
                </dl>

                {/* Usage this period */}
                <div className="mt-8 grid gap-6 border-t border-rule pt-6 md:grid-cols-3">
                  <Meter
                    label="Scholarships at a time"
                    used={ent.activeScholarships.length}
                    max={ent.scholarshipLimit}
                    note="A place frees up when you mark the scholarship submitted or its deadline passes."
                  />
                  <Meter
                    label="Mentor messages this month"
                    used={ent.mentorUsed}
                    max={ent.mentorAllowance}
                    note={ent.periodEnd ? `Resets on ${longDate(ent.periodEnd)}.` : undefined}
                  />
                  <Meter
                    label="AI allowance used"
                    used={ent.aiAllowanceUsedPercent}
                    max={100}
                    percent
                    note="Fair use: covers normal heavy use. Coaching you already have stays readable."
                  />
                </div>

                {ent.activeScholarships.length > 0 && (
                  <div className="mt-6">
                    <h3 className="text-sm font-semibold text-ink">Scholarships you&apos;re working on</h3>
                    <ul className="mt-2 divide-y divide-rule">
                      {ent.activeScholarships.map((s) => (
                        <li key={s.opportunityId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                          <Link href={`/applications/${s.opportunityId}`} className="min-w-0 break-words text-sm font-semibold text-plum hover:underline">{s.title}</Link>
                          <button type="button" onClick={() => release(s.opportunityId, s.title)} disabled={busy !== null} aria-busy={busy === `release-${s.opportunityId}`} className="btn-ghost btn-sm">
                            {busy === `release-${s.opportunityId}` ? "Freeing" : "Finished with it"}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {ent.recurring && !complimentary && (
                  <div className="mt-6 flex flex-wrap gap-3 border-t border-rule pt-6">
                    <button type="button" onClick={manage} disabled={busy !== null} aria-busy={busy === "manage"} className={pastDue ? "btn-brand rounded-xl" : "btn-secondary"}>
                      <CreditCard size={16} aria-hidden="true" />
                      {busy === "manage" ? "Opening" : gateway === "stripe" ? "Manage card and invoices" : "Update card"}
                    </button>
                    {gateway === "paystack" && !sub?.cancelAtPeriodEnd && (
                      <button type="button" onClick={cancelPaystack} disabled={busy !== null} aria-busy={busy === "cancel"} className="btn-ghost">
                        {busy === "cancel" ? "Cancelling" : "Cancel plan"}
                      </button>
                    )}
                    {gateway === "stripe" && <p className="w-full text-sm text-slate">You can cancel from the Stripe page. You keep your plan until the end of the period you paid for.</p>}
                  </div>
                )}
              </>
            )}
            {plan === "free" && (
              <p className="mt-4 text-base text-ink-soft">You have the catalogue, country guides, saved opportunities, CV upload and an eligibility check on every scholarship.</p>
            )}
          </section>

          {/* Plans to move to */}
          {offered.length > 0 && (
            <section aria-labelledby="plans-heading">
              <h2 id="plans-heading" className="font-hero text-2xl font-bold text-ink">{plan === "free" || complimentary ? "Choose a plan" : "Change plan"}</h2>
              <ul className={`mt-4 grid gap-4 ${offered.length >= 3 ? "lg:grid-cols-3" : "md:grid-cols-2"}`}>
                {offered.map((p) => {
                  const o = offer(p)!;
                  const price = planPriceLine(p, naira);
                  return (
                    <li key={p.id} className={`flex flex-col rounded-3xl bg-white p-6 ${p.id === plan ? "ring-2 ring-plum" : ""}`}>
                      <p className="font-hero text-lg font-bold text-ink">{p.name}</p>
                      <p className="mt-1 text-sm text-slate">{PLAN_TAGLINE[p.id]}</p>
                      <p className="mt-4 flex flex-wrap items-baseline gap-x-2">
                        <span className="font-hero text-3xl font-bold tabular-nums text-ink">{price.headline}</span>
                        <span className="text-sm text-slate">{price.detail}</span>
                      </p>
                      <ul className="mt-5 flex-1 space-y-2.5">
                        {planFeatures(p).filter((f) => f !== "Everything in Free").map((f) => (
                          <li key={f} className="flex gap-2 text-sm leading-relaxed text-ink-soft">
                            <Check size={16} className="mt-0.5 shrink-0 text-ok" aria-hidden="true" />
                            {f}
                          </li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        onClick={o.onClick}
                        disabled={o.disabled || busy !== null}
                        aria-busy={busy === `buy-${p.id}` || busy === `change-${p.id}`}
                        className={`${o.disabled ? "btn-secondary" : "btn-brand"} mt-5 rounded-xl`}
                      >
                        {busy === `buy-${p.id}` || busy === `change-${p.id}` ? "One moment" : o.label}
                      </button>
                      {o.note && <p className="mt-2 text-sm text-slate">{o.note}</p>}
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 text-sm text-slate">
                Paid by card through {naira ? "Paystack, in naira" : "Stripe, in US dollars"}. Every plan renews monthly; cancel any time and keep it until the end of the month you paid for.
              </p>
            </section>
          )}

          {/* Payments */}
          <section className={CARD} aria-labelledby="payments-heading">
            <h2 id="payments-heading" className="flex items-center gap-2 font-hero text-xl font-bold text-ink">
              <Receipt size={20} aria-hidden="true" />
              Payments
            </h2>
            {history.length === 0 ? (
              <p className="mt-3 text-sm text-ink-soft">No payments yet. Your receipts will appear here after your first payment.</p>
            ) : (
              <ul className="mt-4 divide-y divide-rule">
                {history.map((h, i) => {
                  // Admin grants are stored as a zero payment: show them as what they are.
                  const granted = h.gateway === "manual" || (/^manual-/.test(h.reference ?? "") && !h.amountLocal);
                  return (
                  <li key={h.reference ?? `${h.paidAt}-${i}`} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3">
                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold text-ink">{granted ? "Complimentary plan from ScolarNav" : h.description || "ScolarNav"}</p>
                      <p className="text-sm text-slate">
                        {longDate(h.paidAt)}
                        {!granted && ` · ${h.gateway === "paystack" ? "Paystack" : "Stripe"}`}
                        {!granted && h.reference ? ` · ref ${h.reference}` : ""}
                      </p>
                    </div>
                    <p className="shrink-0 font-semibold tabular-nums text-ink">{granted ? "Free" : money(h.amountLocal, h.currency)}</p>
                  </li>
                  );
                })}
              </ul>
            )}
          </section>

          <p className="text-sm text-slate">
            A question about a payment? Email{" "}
            <a href={`mailto:${siteConfig.supportEmail}`} className="font-semibold text-plum underline underline-offset-2">{siteConfig.supportEmail}</a>
            {" "}or read the{" "}
            <Link href="/terms" className="font-semibold text-plum underline underline-offset-2">terms</Link>.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function BillingPage() {
  return (
    <Suspense fallback={<SkeletonPage variant="detail" />}>
      <Billing />
    </Suspense>
  );
}
