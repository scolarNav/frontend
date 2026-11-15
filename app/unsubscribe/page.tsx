"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BellOff, CircleCheck, LoaderCircle, MailX } from "lucide-react";
import { AuthShell, authStyles } from "@/components/AuthShell";
import { Alert } from "@/components/ui/States";
import { ApiError, api } from "@/lib/api";

const TONE = "light" as const;

type Result = { email: string; category: string; label: string; all?: boolean };
type State =
  | { kind: "working" }
  | { kind: "done"; r: Result }
  | { kind: "resubscribed"; r: Result }
  | { kind: "failed"; message: string };

/**
 * Landing page for the unsubscribe link in optional emails (/unsubscribe?token=…). Opening it
 * unsubscribes straight away, as people expect; the page then offers "all optional emails" and an undo.
 */
function UnsubscribeContent() {
  const token = useSearchParams().get("token") ?? "";
  const s = authStyles(TONE);
  const [state, setState] = useState<State>(token ? { kind: "working" } : { kind: "failed", message: "This link is incomplete." });
  const [busy, setBusy] = useState<"all" | "undo" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sent = useRef(false);

  useEffect(() => {
    if (!token || sent.current) return;
    sent.current = true;
    api
      .post<Result>("/notifications/unsubscribe", { token }, { auth: false })
      .then((r) => setState({ kind: "done", r }))
      .catch((err) => setState({ kind: "failed", message: err instanceof ApiError ? err.message : "We couldn't update your settings. Please try again." }));
  }, [token]);

  async function unsubscribeAll() {
    setBusy("all");
    setError(null);
    try {
      const r = await api.post<Result>("/notifications/unsubscribe", { token, all: true }, { auth: false });
      setState({ kind: "done", r });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't update your settings. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  async function undo() {
    setBusy("undo");
    setError(null);
    try {
      const r = await api.post<Result>("/notifications/resubscribe", { token }, { auth: false });
      setState({ kind: "resubscribed", r });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't update your settings. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  const outline =
    "flex min-h-touch w-full items-center justify-center rounded-xl px-5 font-button text-sm text-ink ring-1 ring-inset ring-ink transition-colors hover:bg-lilac disabled:opacity-50";

  return (
    <AuthShell tone={TONE}>
      {state.kind === "working" && (
        <div className="text-center" role="status">
          <LoaderCircle size={28} className="mx-auto animate-spin text-plum" aria-hidden="true" />
          <h1 className="mt-5 font-hero text-2xl text-ink sm:text-3xl">Updating your email settings</h1>
        </div>
      )}

      {state.kind === "done" && (
        <div className="text-center" role="status">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-lilac text-plum">
            <BellOff size={22} aria-hidden="true" />
          </span>
          <h1 className="mt-5 font-hero text-2xl text-ink sm:text-3xl">You're unsubscribed</h1>
          <p className="mt-3 text-sm leading-relaxed text-ink-soft">
            {state.r.all ? (
              <>We won&apos;t send optional emails to <strong className="text-ink">{state.r.email}</strong> any more.</>
            ) : (
              <>We won&apos;t send {state.r.label} to <strong className="text-ink">{state.r.email}</strong> any more.</>
            )}{" "}
            You will still get emails about your account, bookings, sessions and payments.
          </p>
          <div className="mt-8 space-y-3">
            {!state.r.all && (
              <button type="button" onClick={unsubscribeAll} disabled={busy !== null} aria-busy={busy === "all"} className={outline}>
                {busy === "all" ? "Updating" : "Unsubscribe from all optional emails"}
              </button>
            )}
            {!state.r.all && (
              <button type="button" onClick={undo} disabled={busy !== null} aria-busy={busy === "undo"} className="min-h-touch w-full text-sm font-semibold text-plum hover:underline disabled:opacity-50">
                {busy === "undo" ? "Updating" : "That was a mistake, keep sending them"}
              </button>
            )}
            <Link href="/profile#email-settings" className={s.submit}>Choose which emails I get</Link>
          </div>
        </div>
      )}

      {state.kind === "resubscribed" && (
        <div className="text-center" role="status">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-ok-soft text-ok">
            <CircleCheck size={22} aria-hidden="true" />
          </span>
          <h1 className="mt-5 font-hero text-2xl text-ink sm:text-3xl">You're subscribed again</h1>
          <p className="mt-3 text-sm text-ink-soft">We&apos;ll keep sending {state.r.label} to {state.r.email}.</p>
          <Link href="/profile#email-settings" className={`mt-8 ${s.submit}`}>Email settings</Link>
        </div>
      )}

      {state.kind === "failed" && (
        <div className="text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-danger-soft text-danger">
            <MailX size={22} aria-hidden="true" />
          </span>
          <h1 className="mt-5 font-hero text-2xl text-ink sm:text-3xl">This link didn&apos;t work</h1>
          <p className="mt-3 text-sm text-ink-soft">{state.message}</p>
          <Link href="/profile#email-settings" className={`mt-8 ${s.submit}`}>Sign in and change your email settings</Link>
        </div>
      )}

      {error && <Alert variant="danger" className="mt-4 text-left">{error}</Alert>}
    </AuthShell>
  );
}

export default function UnsubscribePage() {
  return (
    <Suspense>
      <UnsubscribeContent />
    </Suspense>
  );
}
