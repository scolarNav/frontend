"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CircleCheck } from "lucide-react";
import { AuthHeading, AuthShell, PasswordField, authStyles } from "@/components/AuthShell";
import { Alert } from "@/components/ui/States";
import { ApiError, api } from "@/lib/api";

const TONE = "light" as const;

/** Landing page for the emailed link: /reset-password?token=… (see the API's emailService). */
function ResetPasswordContent() {
  const token = useSearchParams().get("token") ?? "";
  const s = authStyles(TONE);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      setError("The two passwords do not match. Type the same password in both fields.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await api.post("/auth/reset-password", { token, newPassword: password }, { auth: false });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't reset your password. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!token) {
    return (
      <AuthShell tone={TONE}>
        <AuthHeading tone={TONE} title="This link is incomplete" subtitle="Open the link from your reset email again, or ask for a new one." />
        <Link href="/forgot-password" className={`mt-8 ${s.submit}`}>Send a new reset link</Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell tone={TONE}>
      {done ? (
        <div className="text-center" role="status">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-ok-soft text-ok">
            <CircleCheck size={22} aria-hidden="true" />
          </span>
          <h1 className="mt-5 font-hero text-2xl text-ink sm:text-3xl">Password updated</h1>
          <p className="mt-3 text-sm text-ink-soft">You can now sign in with your new password.</p>
          <Link href="/login" className={`mt-8 ${s.submit}`}>Sign in</Link>
        </div>
      ) : (
        <>
          <AuthHeading tone={TONE} title="Choose a new password" subtitle="Use at least 8 characters." />
          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div>
              <label htmlFor="reset-password" className={s.label}>New password</label>
              <PasswordField tone={TONE} id="reset-password" value={password} onChange={setPassword} autoComplete="new-password" minLength={8} placeholder="At least 8 characters" />
            </div>
            <div>
              <label htmlFor="reset-confirm" className={s.label}>Confirm new password</label>
              <PasswordField tone={TONE} id="reset-confirm" value={confirm} onChange={setConfirm} autoComplete="new-password" minLength={8} placeholder="Type it again" />
            </div>
            {error && (
              <Alert variant="danger">
                {error}{" "}
                <Link href="/forgot-password" className="font-semibold underline">Ask for a new link</Link>
              </Alert>
            )}
            <button type="submit" disabled={submitting} aria-busy={submitting} className={s.submit}>
              {submitting ? "Saving" : "Save new password"}
            </button>
          </form>
        </>
      )}
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordContent />
    </Suspense>
  );
}
