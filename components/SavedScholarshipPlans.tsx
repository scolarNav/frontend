"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, BellOff, CalendarCheck, CalendarX } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { Opportunity } from "@/lib/types";
import { Skeleton } from "@/components/ui/Skeleton";
import { Alert } from "@/components/ui/States";

function daysUntil(iso?: string): number | null {
  if (!iso) return null;
  return Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000);
}

type PlanPrefs = { remindersEnabled: boolean; calendarEnabled: boolean };

/**
 * Saved scholarships with a link to each one's dated plan, plus two switches per plan:
 * email reminders when a step is due or behind, and the plan's dates in the personal calendar feed.
 */
export default function SavedScholarshipPlans() {
  const { user } = useAuth();
  const [opps, setOpps] = useState<Opportunity[] | null>(null);
  const [prefs, setPrefs] = useState<Record<string, PlanPrefs>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    const saved = user.savedOpportunities.filter((s) => !["rejected", "withdrawn"].includes(s.status)).slice(0, 12);
    if (saved.length === 0) {
      setOpps([]);
      return;
    }
    Promise.all(
      saved.map((s) =>
        api.get<{ opportunity: Opportunity }>(`/opportunities/${s.opportunity}`, { auth: false }).then((r) => r.opportunity).catch(() => null)
      )
    ).then((rows) => setOpps(rows.filter((o): o is Opportunity => !!o && !(daysUntil(o.deadline) !== null && daysUntil(o.deadline)! < 0))));
    api
      .get<{ plans: (PlanPrefs & { opportunityId: string })[] }>("/calendar/plans")
      .then(({ plans }) => setPrefs(Object.fromEntries(plans.map((p) => [p.opportunityId, { remindersEnabled: p.remindersEnabled, calendarEnabled: p.calendarEnabled }]))))
      .catch(() => {});
  }, [user]);

  async function toggle(id: string, key: keyof PlanPrefs) {
    const before = prefs[id] ?? { remindersEnabled: false, calendarEnabled: false };
    const next = { ...before, [key]: !before[key] };
    setPrefs((p) => ({ ...p, [id]: next }));
    setBusy(`${id}-${key}`);
    setError(null);
    try {
      await api.patch(`/applications/${id}/roadmap`, { [key]: next[key] });
    } catch (e) {
      setPrefs((p) => ({ ...p, [id]: before }));
      setError(e instanceof ApiError ? e.message : "Couldn't save that. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  if (opps === null) return <Skeleton className="mb-8 h-32 rounded-3xl" />;

  const iconBtn = (on: boolean) =>
    `flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors disabled:opacity-50 ${
      on ? "bg-plum text-white hover:bg-plum-soft" : "text-slate ring-1 ring-inset ring-rule-strong hover:bg-lilac hover:text-plum"
    }`;

  return (
    <section className="mb-8" aria-labelledby="plans-heading">
      <h2 id="plans-heading" className="sr-only">Plans for your saved scholarships</h2>
      {opps.length === 0 ? (
        <p className="rounded-3xl bg-white px-6 py-6 text-base text-ink-soft sm:px-9">
          Save a scholarship to get a dated plan for it, counted from today.{" "}
          <Link href="/discover" className="font-semibold text-plum underline-offset-2 hover:underline">Browse scholarships</Link>
        </p>
      ) : (
        <>
          <ul className="space-y-4">
            {opps.map((o) => {
              const left = daysUntil(o.deadline);
              const pr = prefs[o._id] ?? { remindersEnabled: false, calendarEnabled: false };
              return (
                <li key={o._id} className="flex flex-col gap-4 rounded-3xl bg-white px-6 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-9 sm:py-7">
                  <Link href={`/applications/${o._id}#roadmap`} className="group min-w-0 flex-1">
                    <span className="block font-hero text-base font-bold leading-snug text-ink group-hover:text-plum group-hover:underline sm:text-lg">{o.title}</span>
                    <span className="mt-1.5 block text-base text-slate">
                      {left === null ? "No deadline listed" : left === 0 ? "Closes today" : `${left} day${left === 1 ? "" : "s"} left`}
                    </span>
                  </Link>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggle(o._id, "remindersEnabled")}
                      disabled={busy === `${o._id}-remindersEnabled`}
                      aria-pressed={pr.remindersEnabled}
                      aria-label={`Email reminders for ${o.title}`}
                      title={pr.remindersEnabled ? "Email reminders on" : "Email reminders off"}
                      className={iconBtn(pr.remindersEnabled)}
                    >
                      {pr.remindersEnabled ? <Bell size={18} aria-hidden="true" /> : <BellOff size={18} aria-hidden="true" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggle(o._id, "calendarEnabled")}
                      disabled={busy === `${o._id}-calendarEnabled`}
                      aria-pressed={pr.calendarEnabled}
                      aria-label={`Sync ${o.title} to my calendar`}
                      title={pr.calendarEnabled ? "In your calendar" : "Not in your calendar"}
                      className={iconBtn(pr.calendarEnabled)}
                    >
                      {pr.calendarEnabled ? <CalendarCheck size={18} aria-hidden="true" /> : <CalendarX size={18} aria-hidden="true" />}
                    </button>
                    <Link
                      href={`/applications/${o._id}#roadmap`}
                      className="ml-1 inline-flex min-h-touch items-center justify-center rounded-xl px-5 font-button text-sm text-ink ring-1 ring-inset ring-ink transition-colors hover:bg-lilac sm:px-7 sm:text-base"
                    >
                      Open plan
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 px-1 text-xs text-slate">
            The bell sends an email when a step is due or behind. The calendar adds the plan&apos;s dates to your calendar link below.
          </p>
          {error && <Alert variant="danger" className="mt-3">{error}</Alert>}
        </>
      )}
    </section>
  );
}
