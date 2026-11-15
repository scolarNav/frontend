"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { MailCheck } from "lucide-react";
import { AuthHeading, AuthShell, authStyles } from "@/components/AuthShell";
import { Alert } from "@/components/ui/States";
import { ApiError, api } from "@/lib/api";

const TONE = "light" as const;

/** Asks the API to email a reset link. The API answers the same way whether or not the account exists. */
function ForgotPasswordContent() {
  const searchParams = useSearchParams();
  const s = authStyles(TONE);
  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.post("/auth/forgot-password", { email: email.trim() }, { auth: false });
      setSentTo(email.trim());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't send the reset link. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell tone={TONE}>
      {sentTo ? (
        <div className="text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-lilac text-plum">
            <MailCheck size={22} aria-hidden="true" />
          </span>
          <h1 className="mt-5 font-hero text-2xl text-ink sm:text-3xl">Check your email</h1>
          <p className="mt-3 text-sm leading-relaxed text-ink-soft" role="status">
            If an account exists for <span className="font-semibold text-ink">{sentTo}</span>, we have sent a link to reset your password. It can take a few minutes, so check your spam folder too.
          </p>
          <button type="button" onClick={() => setSentTo(null)} className={`mt-6 min-h-touch text-sm ${s.link}`}>
            Use a different email
          </button>
        </div>
      ) : (
        <>
          <AuthHeading tone={TONE} title="Reset your password" subtitle="Enter your account email and we will send you a reset link." />
          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div>
              <label htmlFor="forgot-email" className={s.label}>Email</label>
              <input
                id="forgot-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={s.input}
                placeholder="e.g. john@example.com"
              />
            </div>
            {error && <Alert variant="danger">{error}</Alert>}
            <button type="submit" disabled={submitting} aria-busy={submitting} className={s.submit}>
              {submitting ? "Sending link" : "Send reset link"}
            </button>
          </form>
        </>
      )}

      <p className="mt-6 text-center text-sm text-ink-soft">
        Remembered it? <Link href="/login" className={s.link}>Back to sign in</Link>
      </p>
    </AuthShell>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense>
      <ForgotPasswordContent />
    </Suspense>
  );
}
