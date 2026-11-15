"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import type { CredentialResponse } from "@react-oauth/google";
import { useAuth } from "@/lib/auth-context";
import { ApiError, isEarlyAccessError } from "@/lib/api";
import { EarlyAccessNotice, WaitlistConfirmation, useInviteOnly } from "@/components/EarlyAccess";
import { Alert } from "@/components/ui/States";
import TurnstileWidget, { turnstileEnabled } from "@/components/TurnstileWidget";
import { AuthHeading, AuthShell, GoogleButton, OrDivider, PasswordField, authStyles } from "@/components/AuthShell";

const TONE = "light" as const;

function LoginContent() {
  const { login, googleLogin } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next");
  const s = authStyles(TONE);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaKey, setCaptchaKey] = useState(0);
  const inviteOnly = useInviteOnly();
  // Set when the API turned this login away because the site is invite-only. Holds the email we'll write to.
  const [waitlisted, setWaitlisted] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await login(email, password, captchaToken);
      router.push(next || (user.isCoach ? "/coaches/dashboard" : "/dashboard"));
    } catch (err) {
      if (isEarlyAccessError(err)) { setWaitlisted(email); return; }
      setError(err instanceof ApiError ? err.message : "Couldn't sign you in. Please try again.");
      setCaptchaKey((k) => k + 1); // a token only works once, so ask for a fresh one
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleSuccess(response: CredentialResponse) {
    if (!response.credential) return;
    setError(null);
    setSubmitting(true);
    try {
      const { isNew, user } = await googleLogin(response.credential);
      router.push(next || (user.isCoach ? "/coaches/dashboard" : (isNew ? "/onboarding" : "/dashboard")));
    } catch (err) {
      if (isEarlyAccessError(err)) { setWaitlisted(""); return; }
      setError(err instanceof ApiError ? err.message : "Google sign-in failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (waitlisted !== null) {
    return (
      <AuthShell tone={TONE}>
        <WaitlistConfirmation tone={TONE} email={waitlisted || undefined} />
      </AuthShell>
    );
  }

  return (
    <AuthShell tone={TONE}>
      <AuthHeading tone={TONE} title="Welcome back" subtitle="Sign in to your ScolarNav account." />

      {inviteOnly && <EarlyAccessNotice tone={TONE} />}

      <div className="mt-8">
        <GoogleButton
          tone={TONE}
          text="signin_with"
          onSuccess={handleGoogleSuccess}
          onError={() => setError("Google sign-in failed. Please try again.")}
        />
      </div>

      <OrDivider tone={TONE} />

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="login-email" className={s.label}>Email</label>
          <input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={s.input}
            placeholder="e.g. john@example.com"
          />
        </div>
        <div>
          <label htmlFor="login-password" className={s.label}>Password</label>
          <PasswordField tone={TONE} id="login-password" value={password} onChange={setPassword} autoComplete="current-password" placeholder="Your password" />
          <Link href={email ? `/forgot-password?email=${encodeURIComponent(email)}` : "/forgot-password"} className={`mt-2 inline-flex min-h-touch items-center text-sm ${s.link}`}>
            Forgot password?
          </Link>
        </div>

        <TurnstileWidget onToken={setCaptchaToken} resetKey={captchaKey} />

        {error && <Alert variant="danger">{error}</Alert>}

        <button type="submit" disabled={submitting || (turnstileEnabled && !captchaToken)} aria-busy={submitting} className={s.submit}>
          {submitting ? "Signing in" : "Sign in"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-ink-soft">
        New here?{" "}
        <Link href={next ? `/register?next=${encodeURIComponent(next)}` : "/register"} className={s.link}>
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginContent />
    </Suspense>
  );
}
