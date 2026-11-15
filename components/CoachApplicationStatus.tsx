"use client";

import { useState } from "react";
import Link from "next/link";
import { CircleCheck, Clock, Circle, ExternalLink } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { CoachApplication, CoachEligibility } from "@/lib/types";
import { FORM_CARD } from "@/components/FormShell";
import { Alert } from "@/components/ui/States";

const day = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "");

type StepState = "done" | "current" | "next";

function Step({ state, title, sub, last = false }: { state: StepState; title: string; sub?: string; last?: boolean }) {
  const Icon = state === "done" ? CircleCheck : state === "current" ? Clock : Circle;
  const tone = state === "done" ? "text-ok" : state === "current" ? "text-info" : "text-rule-strong";
  return (
    <li className="relative flex gap-4 pb-6 last:pb-0">
      {!last && <span aria-hidden="true" className="absolute left-3 top-7 h-full w-px bg-rule" />}
      <Icon size={24} className={`relative shrink-0 bg-white ${tone}`} aria-hidden="true" />
      <div className="min-w-0">
        <p className={`font-semibold ${state === "next" ? "text-slate" : "text-ink"}`}>
          {title}
          <span className="sr-only"> ({state === "done" ? "done" : state === "current" ? "in progress" : "not yet"})</span>
        </p>
        {sub && <p className="mt-0.5 text-sm text-ink-soft">{sub}</p>}
      </div>
    </li>
  );
}

/**
 * What an applicant sees while their coach application waits for review: where it is, everything they sent,
 * and a way to correct it. Approved applicants never see this (they are sent to the coach portal).
 */
export default function CoachApplicationStatus({
  eligibility,
  justSubmitted = false,
  onUpdated,
}: {
  eligibility: CoachEligibility;
  justSubmitted?: boolean;
  onUpdated: (coach: CoachApplication) => void;
}) {
  const app = eligibility.coach!;
  const verified = eligibility.verifiedAwards[0];
  const pendingProof = eligibility.pendingAwards[0];
  const rejectedProof = !verified && !pendingProof ? eligibility.rejectedAwards[0] : undefined;
  const isPanel = app.credential === "panel_member";

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({
    bio: app.bio,
    sessionFeeUSD: String(app.sessionFeeUSD),
    linkedIn: app.linkedIn ?? "",
    applicationNote: app.applicationNote,
    credentialYear: app.credentialYear ? String(app.credentialYear) : "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (draft.bio.trim().length < 50) return setError("Your bio needs at least 50 characters.");
    if (draft.applicationNote.trim().length < 100) return setError("Your note on why you are qualified needs at least 100 characters.");
    if (draft.linkedIn.trim() && !/^https?:\/\/\S+\.\S+/.test(draft.linkedIn.trim())) return setError("Enter your LinkedIn link starting with https://");
    setSaving(true);
    setError(null);
    try {
      const { coach } = await api.patch<{ coach: CoachApplication }>("/coaches/portal/me", {
        bio: draft.bio.trim(),
        sessionFeeUSD: Number(draft.sessionFeeUSD) || 0,
        linkedIn: draft.linkedIn.trim() || null,
        applicationNote: draft.applicationNote.trim(),
        credentialYear: draft.credentialYear ? Number(draft.credentialYear) : undefined,
      });
      onUpdated(coach);
      setEditing(false);
      setSaved(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't save your changes. Try again.");
    } finally {
      setSaving(false);
    }
  }

  const credentialStep: { state: StepState; title: string; sub: string } = isPanel
    ? { state: "done", title: "Selection panel invitation", sub: "Confirmed by ScolarNav." }
    : verified
      ? { state: "done", title: "Award verified", sub: `${verified.scholarshipTitle} (${verified.awardYear}).` }
      : pendingProof
        ? { state: "current", title: "We are checking your award proof", sub: `${pendingProof.scholarshipTitle} (${pendingProof.awardYear}). We review it together with your profile.` }
        : { state: "current", title: "Award proof needed", sub: "Your last proof was not accepted. Send a different one so we can review your application." };

  return (
    <div className="space-y-6">
      {justSubmitted && <Alert variant="ok">Application sent. We have emailed you a copy of what happens next.</Alert>}
      {saved && <Alert variant="ok">Changes saved.</Alert>}

      <section className={FORM_CARD} aria-labelledby="progress-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="progress-heading" className="font-hero text-2xl font-bold text-ink">Where your application is</h2>
          <span className="badge badge-warn">Under review</span>
        </div>
        <ol className="mt-6">
          <Step {...credentialStep} />
          <Step state="done" title="Application sent" sub={`On ${day(app.createdAt)}.`} />
          <Step
            state={credentialStep.state === "done" ? "current" : "next"}
            title="We review your profile"
            sub="Usually within a few working days. We email you as soon as we decide."
          />
          <Step state="next" title="Your coach portal opens" sub="When you are approved, you land in your coach portal the next time you open ScolarNav." last />
        </ol>
        {rejectedProof && (
          <div className="mt-6 rounded-2xl bg-lilac p-4">
            {rejectedProof.reviewNote && <p className="text-sm text-ink-soft"><span className="font-semibold text-ink">Our note:</span> {rejectedProof.reviewNote}</p>}
            <Link href="/verify-award?from=coach" className="btn-brand btn-sm mt-3 rounded-xl">Send different proof</Link>
          </div>
        )}
        {pendingProof && (
          <Link href="/verify-award" className="mt-6 inline-flex min-h-touch items-center text-sm font-semibold text-plum underline underline-offset-2">
            See my award proof
          </Link>
        )}
      </section>

      <section className={FORM_CARD} aria-labelledby="app-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="app-heading" className="font-hero text-2xl font-bold text-ink">Your application</h2>
          {!editing && (
            <button type="button" onClick={() => { setEditing(true); setSaved(false); }} className="btn-secondary btn-sm">
              Edit application
            </button>
          )}
        </div>

        {editing ? (
          <form onSubmit={save} className="mt-6 space-y-5" noValidate>
            {error && <Alert variant="danger">{error}</Alert>}
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="ea-fee" className="label">Session fee (USD)</label>
                <input id="ea-fee" type="number" inputMode="decimal" min={0} value={draft.sessionFeeUSD} onChange={(e) => setDraft((d) => ({ ...d, sessionFeeUSD: e.target.value }))} className="input" />
              </div>
              <div>
                <label htmlFor="ea-year" className="label">{isPanel ? "Year of panel service" : "Year you won"}</label>
                <input id="ea-year" type="number" inputMode="numeric" min={1950} max={new Date().getFullYear()} value={draft.credentialYear} onChange={(e) => setDraft((d) => ({ ...d, credentialYear: e.target.value }))} className="input" />
              </div>
            </div>
            <div>
              <label htmlFor="ea-li" className="label">LinkedIn profile URL <span className="font-normal text-slate">(optional)</span></label>
              <input id="ea-li" type="url" inputMode="url" value={draft.linkedIn} onChange={(e) => setDraft((d) => ({ ...d, linkedIn: e.target.value }))} className="input" placeholder="https://linkedin.com/in/" />
            </div>
            <div>
              <label htmlFor="ea-bio" className="label">Bio</label>
              <textarea id="ea-bio" rows={4} maxLength={1000} value={draft.bio} onChange={(e) => setDraft((d) => ({ ...d, bio: e.target.value }))} className="textarea" />
              <p className="help flex justify-end">{draft.bio.length}/1000</p>
            </div>
            <div>
              <label htmlFor="ea-note" className="label">Why you are qualified</label>
              <textarea id="ea-note" rows={6} maxLength={2000} value={draft.applicationNote} onChange={(e) => setDraft((d) => ({ ...d, applicationNote: e.target.value }))} className="textarea" />
              <p className="help flex justify-end">{draft.applicationNote.length}/2000</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button type="submit" disabled={saving} aria-busy={saving} className="btn-brand rounded-xl">{saving ? "Saving" : "Save changes"}</button>
              <button type="button" onClick={() => { setEditing(false); setError(null); }} className="btn-secondary">Cancel</button>
            </div>
          </form>
        ) : (
          <dl className="mt-6 space-y-5">
            <div className="flex items-center gap-4">
              {app.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={app.photoUrl} alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded-full object-cover" />
              ) : (
                <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-plum font-hero text-xl font-bold text-white">{app.name[0]}</span>
              )}
              <div className="min-w-0">
                <dt className="sr-only">Name</dt>
                <dd className="break-words font-hero text-xl font-bold text-ink">{app.name}</dd>
                <dd className="text-sm text-slate">
                  {isPanel ? "Selection panel member" : "Scholarship winner"}
                  {app.credentialYear ? ` · ${app.credentialYear}` : ""}
                </dd>
              </div>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-slate">Session fee</dt>
                <dd className="font-semibold tabular-nums text-ink">${app.sessionFeeUSD} per session</dd>
              </div>
              <div>
                <dt className="text-sm text-slate">LinkedIn</dt>
                <dd className="break-all text-ink">
                  {app.linkedIn ? (
                    <a href={app.linkedIn} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-plum underline">
                      {app.linkedIn} <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="text-slate">Not added</span>
                  )}
                </dd>
              </div>
            </div>
            <div>
              <dt className="text-sm text-slate">Scholarships you will coach for</dt>
              <dd className="mt-2 flex flex-wrap gap-2">
                {app.scholarships.map((s) => (
                  <span key={s.opportunityId} className="rounded-full bg-lilac px-3 py-1 text-sm font-semibold text-plum">{s.opportunityTitle}</span>
                ))}
              </dd>
              <dd className="mt-2 text-sm text-slate">You can add more scholarships from your coach portal once you are approved.</dd>
            </div>
            <div>
              <dt className="text-sm text-slate">Bio</dt>
              <dd className="mt-1 whitespace-pre-line break-words text-ink-soft">{app.bio}</dd>
            </div>
            <div>
              <dt className="text-sm text-slate">Why you are qualified</dt>
              <dd className="mt-1 whitespace-pre-line break-words text-ink-soft">{app.applicationNote}</dd>
            </div>
            <p className="text-sm text-slate">Sent {day(app.createdAt)}{app.updatedAt && app.updatedAt !== app.createdAt ? ` · last changed ${day(app.updatedAt)}` : ""}</p>
          </dl>
        )}
      </section>
    </div>
  );
}
