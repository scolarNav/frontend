"use client";

import { useState } from "react";
import { CalendarDays, Check, Copy, Download, Mail, RefreshCw, type LucideIcon } from "lucide-react";
import { api, ApiError, downloadFile } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { Alert } from "@/components/ui/States";

type Prefs = { weeklyRoadmapEmail: boolean; roadmapInCalendar: boolean };

/** A labelled on/off switch. */
export function Switch({
  id,
  checked,
  onChange,
  label,
  hint,
  Icon,
  disabled,
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint: string;
  Icon: LucideIcon;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-start gap-4">
      <span aria-hidden="true" className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-lilac text-plum">
        <Icon size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="block cursor-pointer text-base font-semibold text-ink">{label}</label>
        <p id={`${id}-hint`} className="mt-0.5 text-sm leading-relaxed text-slate">{hint}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={`${id}-hint`}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-1 inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${checked ? "bg-plum" : "bg-rule-strong"}`}
      >
        <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-6" : "translate-x-1"}`} />
      </button>
    </div>
  );
}

/**
 * Calendar and email controls for the week-by-week roadmap on /roadmap:
 * the Monday email, the roadmap in the personal calendar feed, a one-click Google Calendar subscription,
 * an .ics download, and the private feed link (with a reset).
 */
export default function RoadmapCalendarCard() {
  const { user, refreshUser } = useAuth();
  const [prefs, setPrefs] = useState<Prefs>({
    weeklyRoadmapEmail: user?.notificationPrefs?.weeklyRoadmapEmail !== false,
    roadmapInCalendar: user?.notificationPrefs?.roadmapInCalendar !== false,
  });
  const [saving, setSaving] = useState(false);
  const [feed, setFeed] = useState<{ url: string; googleCalendarAdd: string } | null>(null);
  const [busy, setBusy] = useState<"google" | "ics" | "link" | "reset" | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(next: Partial<Prefs>) {
    const before = prefs;
    setPrefs({ ...prefs, ...next });
    setSaving(true);
    setError(null);
    try {
      const { notificationPrefs } = await api.patch<{ notificationPrefs: Prefs }>("/profile/notifications", next);
      setPrefs(notificationPrefs);
      refreshUser().catch(() => {});
    } catch (e) {
      setPrefs(before);
      setError(e instanceof ApiError ? e.message : "Couldn't save that. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function getFeed(rotate = false) {
    const f = await api.post<{ url: string; googleCalendarAdd: string }>("/calendar/feed", { rotate });
    setFeed(f);
    return f;
  }

  async function addToGoogle() {
    // Open the tab now (inside the click) so pop-up blockers allow it, then point it at Google.
    const tab = window.open("about:blank", "_blank");
    setBusy("google");
    setError(null);
    try {
      if (!prefs.roadmapInCalendar) await save({ roadmapInCalendar: true });
      const f = feed ?? (await getFeed());
      if (tab) tab.location.href = f.googleCalendarAdd;
      else window.location.href = f.googleCalendarAdd;
    } catch (e) {
      tab?.close();
      setError(e instanceof ApiError ? e.message : "Couldn't create your calendar link.");
    } finally {
      setBusy(null);
    }
  }

  async function download() {
    setBusy("ics");
    setError(null);
    try {
      await downloadFile("/profile/roadmap.ics", "scolarnav-weekly-roadmap.ics");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't download the calendar file.");
    } finally {
      setBusy(null);
    }
  }

  async function showLink(rotate = false) {
    setBusy(rotate ? "reset" : "link");
    setError(null);
    try {
      await getFeed(rotate);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't create your calendar link.");
    } finally {
      setBusy(null);
    }
  }

  async function copy() {
    if (!feed) return;
    try {
      await navigator.clipboard.writeText(feed.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked: the field is selectable */
    }
  }

  const outline =
    "inline-flex min-h-touch items-center justify-center gap-2 rounded-xl px-4 font-button text-sm text-ink ring-1 ring-inset ring-ink transition-colors hover:bg-lilac disabled:opacity-50";

  return (
    <section aria-labelledby="roadmap-calendar-heading" className="mb-8 rounded-3xl bg-white px-6 py-6 sm:px-9 sm:py-8">
      <h2 id="roadmap-calendar-heading" className="font-hero text-lg font-bold text-ink sm:text-xl">Calendar and reminders</h2>
      <p className="mt-1 text-sm text-slate">Keep your weeks in front of you, wherever you plan your time.</p>

      <div className="mt-6 space-y-5">
        <Switch
          id="weekly-email"
          Icon={Mail}
          checked={prefs.weeklyRoadmapEmail}
          onChange={(v) => save({ weeklyRoadmapEmail: v })}
          disabled={saving}
          label="Weekly email"
          hint="Every Monday morning: this week's tasks, the milestone, and anything left from earlier weeks."
        />
        <Switch
          id="roadmap-calendar"
          Icon={CalendarDays}
          checked={prefs.roadmapInCalendar}
          onChange={(v) => save({ roadmapInCalendar: v })}
          disabled={saving}
          label="Show my weeks in my calendar"
          hint="Each week appears in your calendar, together with any scholarship plans you sync. Dates update when your plan changes."
        />
      </div>

      <div className="mt-7 flex flex-wrap gap-3 border-t border-rule pt-6">
        <button type="button" onClick={addToGoogle} disabled={busy !== null} aria-busy={busy === "google"} className="btn-brand rounded-xl">
          <CalendarDays size={16} aria-hidden="true" />
          {busy === "google" ? "Opening Google Calendar" : "Add to Google Calendar"}
        </button>
        <button type="button" onClick={download} disabled={busy !== null} aria-busy={busy === "ics"} className={outline}>
          <Download size={16} aria-hidden="true" />
          {busy === "ics" ? "Preparing file" : "Download for Apple or Outlook"}
        </button>
        {!feed && (
          <button type="button" onClick={() => showLink(false)} disabled={busy !== null} aria-busy={busy === "link"} className="inline-flex min-h-touch items-center px-2 text-sm font-semibold text-plum hover:underline disabled:opacity-50">
            {busy === "link" ? "Creating link" : "Show my private calendar link"}
          </button>
        )}
      </div>

      {feed && (
        <div className="mt-5 rounded-2xl bg-lilac p-4">
          <label htmlFor="roadmap-feed-url" className="text-sm font-semibold text-ink">Your private calendar link</label>
          <div className="mt-2 flex gap-2">
            <input
              id="roadmap-feed-url"
              readOnly
              value={feed.url}
              onFocus={(e) => e.currentTarget.select()}
              className="min-h-touch min-w-0 flex-1 rounded-xl border border-rule-strong bg-white px-3 text-sm text-ink"
            />
            <button type="button" onClick={copy} className={outline} aria-label={copied ? "Copied" : "Copy link"}>
              {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
              <span className="hidden sm:inline">{copied ? "Copied" : "Copy"}</span>
            </button>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-ink-soft">
            Any calendar app can subscribe to this link (in Google Calendar: Other calendars, then From URL). Anyone with it can see your
            dates, so keep it private.{" "}
            <button type="button" onClick={() => showLink(true)} disabled={busy !== null} className="inline-flex items-center gap-1 font-semibold text-danger hover:underline disabled:opacity-50">
              <RefreshCw size={12} aria-hidden="true" />
              {busy === "reset" ? "Resetting" : "Reset link"}
            </button>
          </p>
        </div>
      )}

      {error && <Alert variant="danger" className="mt-4">{error}</Alert>}
    </section>
  );
}
