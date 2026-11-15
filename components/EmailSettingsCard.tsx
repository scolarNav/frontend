"use client";

import { useEffect, useState } from "react";
import { BellRing, CalendarClock, Map as MapIcon, Newspaper, RotateCcw } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { Alert } from "@/components/ui/States";
import { Switch } from "@/components/RoadmapCalendarCard";

type Key = "weeklyDigest" | "deadlineReminders" | "planReminders" | "weeklyRoadmapEmail" | "reopenedAlerts";
type Prefs = Record<Key, boolean>;

const ROWS: { key: Key; label: string; hint: string; Icon: typeof BellRing }[] = [
  { key: "deadlineReminders", label: "Deadline reminders", hint: "14, 7 and 2 days before a saved scholarship closes. Stops once you mark it submitted.", Icon: BellRing },
  { key: "reopenedAlerts", label: "“It's open again” alerts", hint: "When a saved scholarship that had closed opens a new cycle.", Icon: RotateCcw },
  { key: "weeklyRoadmapEmail", label: "Monday roadmap email", hint: "This week's tasks from your week-by-week roadmap (Pro).", Icon: MapIcon },
  { key: "planReminders", label: "Scholarship plan reminders", hint: "When a step in a scholarship plan is due or behind. Switch each plan on from its bell.", Icon: CalendarClock },
  { key: "weeklyDigest", label: "New opportunities each week", hint: "A Monday round-up of new scholarships that match your study goals.", Icon: Newspaper },
];

/** Profile card: which optional emails the student gets. Matches the unsubscribe links in those emails. */
export default function EmailSettingsCard({ className = "" }: { className?: string }) {
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [saving, setSaving] = useState<Key | "all" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<{ notificationPrefs: Prefs }>("/profile/notifications")
      .then(({ notificationPrefs }) => setPrefs(notificationPrefs))
      .catch(() => setError("Couldn't load your email settings."));
  }, []);

  async function save(next: Partial<Prefs>, which: Key | "all") {
    if (!prefs) return;
    const before = prefs;
    setPrefs({ ...prefs, ...next });
    setSaving(which);
    setError(null);
    try {
      const { notificationPrefs } = await api.patch<{ notificationPrefs: Prefs }>("/profile/notifications", next);
      setPrefs(notificationPrefs);
    } catch (e) {
      setPrefs(before);
      setError(e instanceof ApiError ? e.message : "Couldn't save that. Please try again.");
    } finally {
      setSaving(null);
    }
  }

  const allOff = !!prefs && ROWS.every((r) => !prefs[r.key]);

  return (
    <section id="email-settings" aria-labelledby="email-settings-heading" className={`scroll-mt-8 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="email-settings-heading" className="font-hero text-lg font-bold text-ink sm:text-xl">Email settings</h2>
          <p className="mt-1 max-w-prose text-sm text-slate">Choose the optional emails you get. Every one of them also has an unsubscribe link at the bottom.</p>
        </div>
        {prefs && (
          <button
            type="button"
            onClick={() => save(Object.fromEntries(ROWS.map((r) => [r.key, allOff])) as Partial<Prefs>, "all")}
            disabled={saving !== null}
            className="inline-flex min-h-touch items-center text-sm font-semibold text-plum hover:underline disabled:opacity-50"
          >
            {allOff ? "Turn all on" : "Turn all off"}
          </button>
        )}
      </div>

      {prefs ? (
        <div className="mt-6 space-y-5">
          {ROWS.map((r) => (
            <Switch
              key={r.key}
              id={`email-${r.key}`}
              Icon={r.Icon}
              checked={prefs[r.key]}
              onChange={(v) => save({ [r.key]: v } as Partial<Prefs>, r.key)}
              disabled={saving !== null}
              label={r.label}
              hint={r.hint}
            />
          ))}
        </div>
      ) : (
        !error && <div aria-hidden="true" className="mt-6 h-40 animate-soft-pulse rounded-2xl bg-lilac" />
      )}

      <p className="mt-6 rounded-2xl bg-lilac px-4 py-3 text-sm text-ink-soft">
        Always sent: account and security emails, password resets, booking and session updates, and payment emails.
      </p>
      {error && <Alert variant="danger" className="mt-4">{error}</Alert>}
    </section>
  );
}
