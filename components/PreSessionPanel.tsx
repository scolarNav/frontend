"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { PRE_SESSION_FOCUS, PreSession } from "@/lib/types";
import PreSessionForm, { draftFromPreSession, emptyPreSession, PreSessionDraft, PreSessionErrors, preSessionPayload, validatePreSession } from "@/components/PreSessionForm";
import { Alert } from "@/components/ui/States";
import { ChevronDown, ClipboardList } from "lucide-react";

const STAGE_LABEL: Record<PreSession["currentStage"], string> = {
  not_started: "Not started",
  researching: "Researching",
  drafting: "Drafting",
  nearly_ready: "Nearly ready",
};

/** The student's own pre-session answers, with an edit form while the session is still ahead. */
export default function PreSessionPanel({
  bookingId,
  preSession,
  editable,
  onSaved,
  defaultEditing = false,
  defaultOpen = false,
  onClose,
}: {
  bookingId: string;
  preSession?: PreSession;
  editable: boolean;
  onSaved: (p: PreSession) => void;
  /** Open straight into the form (the "Add answers" button on the sessions page). */
  defaultEditing?: boolean;
  /** Show the answers expanded. */
  defaultOpen?: boolean;
  /** Called after saving or cancelling, so a page can close the panel. */
  onClose?: () => void;
}) {
  const [editing, setEditing] = useState(defaultEditing && editable);
  const [draft, setDraft] = useState<PreSessionDraft>(preSession ? draftFromPreSession(preSession) : emptyPreSession);
  const [errors, setErrors] = useState<PreSessionErrors>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    const found = validatePreSession(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    setError(null);
    try {
      const { preSession: saved } = await api.put<{ preSession: PreSession }>(`/coaches/bookings/${bookingId}/pre-session`, preSessionPayload(draft));
      onSaved(saved);
      setEditing(false);
      onClose?.();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not save your answers.");
    } finally {
      setSaving(false);
    }
  }

  if (editing) {
    return (
      <div className="mt-5 rounded-2xl bg-lilac/60 p-5">
        <PreSessionForm value={draft} onChange={setDraft} errors={errors} idPrefix={`ps-${bookingId}`} />
        {error && <Alert variant="danger" className="mt-4">{error}</Alert>}
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" onClick={save} disabled={saving} aria-busy={saving} className="btn-brand rounded-xl">
            {saving ? "Saving" : "Save answers"}
          </button>
          <button type="button" onClick={() => { setEditing(false); onClose?.(); }} disabled={saving} className="btn-secondary rounded-xl">Cancel</button>
        </div>
      </div>
    );
  }

  return (
    <details open={defaultOpen || undefined} className="group mt-5 rounded-2xl ring-1 ring-inset ring-rule">
      <summary className="flex min-h-touch cursor-pointer list-none items-center justify-between gap-3 px-4 py-2 text-sm font-semibold text-ink [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2">
          <ClipboardList size={16} className="text-plum" aria-hidden="true" />
          {preSession ? "Your answers for the coach" : "Add your pre-session answers"}
          {!preSession && editable && <span className="rounded-full bg-brand/10 px-2 py-0.5 text-xs font-semibold text-brand-deep">To do</span>}
        </span>
        <ChevronDown size={18} className="shrink-0 text-slate transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="px-4 pb-4">
      {preSession ? (
        <div className="mt-2 space-y-3 text-sm">
          <div>
            <p className="text-slate">Goal</p>
            <p className="text-ink-soft">{preSession.goal}</p>
          </div>
          <div>
            <p className="text-slate">Focus</p>
            <p className="text-ink-soft">
              {preSession.focusAreas.map((f) => PRE_SESSION_FOCUS.find((x) => x.value === f)?.label ?? f).join(", ")} · {STAGE_LABEL[preSession.currentStage]}
            </p>
          </div>
          {preSession.specificQuestions.length > 0 && (
            <div>
              <p className="text-slate">Your questions</p>
              <ul className="list-disc pl-5 text-ink-soft">
                {preSession.specificQuestions.map((q) => <li key={q}>{q}</li>)}
              </ul>
            </div>
          )}
          <p className="text-slate">{preSession.shareProfileWithCoach ? "Your profile is shared with the coach." : "Your profile is not shared with the coach."}</p>
        </div>
      ) : (
        <p className="mt-2 text-sm text-slate">Your coach has not received any answers yet. A few lines on your goal help them prepare.</p>
      )}
      {editable && (
        <button type="button" onClick={() => setEditing(true)} className={`mt-4 rounded-xl ${preSession ? "btn-secondary" : "btn-brand"}`}>
          {preSession ? "Edit answers" : "Answer now"}
        </button>
      )}
      </div>
    </details>
  );
}
