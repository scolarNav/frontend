"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CircleCheck, LoaderCircle, MailX } from "lucide-react";
import { AuthHeading, AuthShell, authStyles } from "@/components/AuthShell";
import { Alert } from "@/components/ui/States";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const TONE = "light" as const;

type State = { kind: "checking" } | { kind: "done" } | { kind: "failed"; message: string };

/**
 * Landing page for the link in the verification email: /verify-email?token=… (see the API's
 * emailService). The token is single-use, so it is sent once even under React's double effects.
 */
function VerifyEmailContent() {
  const token = useSearchParams().get("token") ?? "";
  const { user, refreshUser } = useAuth();
  const s = authStyles(TONE);
  const [state, setState] = useState<State>(token ? { kind: "checking" } : { kind: "failed", message: "This link is incomplete." });
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState<string | null>(null);
  const sent = useRef(false);

  useEffect(() => {
    if (!token || sent.current) return;
    sent.current = true;
    api
      .post("/auth/verify-email", { token }, { auth: false })
      .then(async () => {
        setState({ kind: "done" });
        await refreshUser().catch(() => {});
      })
      .catch((err) =>
        setState({ kind: "failed", message: err instanceof ApiError ? err.message : "We couldn't verify your email. Please try again." })
      );
  }, [token, refreshUser]);

  async function resend() {
    setResending(true);
    setResent(null);
    try {
      await api.post("/auth/resend-verification");
      setResent("A new link is on its way. Check your inbox and spam folder.");
    } catch (err) {
      setResent(err instanceof ApiError ? err.message : "Couldn't send a new link. Please try again.");
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthShell tone={TONE}>
      {state.kind === "checking" && (
        <div className="text-center" role="status">
          <LoaderCircle size={28} className="mx-auto animate-spin text-plum" aria-hidden="true" />
          <h1 className="mt-5 font-hero text-2xl text-ink sm:text-3xl">Verifying your email</h1>
          <p className="mt-3 text-sm text-ink-soft">This takes a second.</p>
        </div>
      )}

      {state.kind === "done" && (
        <div className="text-center" role="status">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-ok-soft text-ok">
            <CircleCheck size={22} aria-hidden="true" />
          </span>
          <h1 className="mt-5 font-hero text-2xl text-ink sm:text-3xl">Email verified</h1>
          <p className="mt-3 text-sm text-ink-soft">Thanks. Your ScolarNav account is confirmed.</p>
          <Link href={user ? "/dashboard" : "/login"} className={`mt-8 ${s.submit}`}>
            {user ? "Go to your dashboard" : "Sign in"}
          </Link>
        </div>
      )}

      {state.kind === "failed" && (
        <div className="text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-danger-soft text-danger">
            <MailX size={22} aria-hidden="true" />
          </span>
          <AuthHeading tone={TONE} title="This link didn't work" subtitle={state.message} />
          {user ? (
            <>
              <button type="button" onClick={resend} disabled={resending} aria-busy={resending} className={`mt-8 ${s.submit}`}>
                {resending ? "Sending" : "Send me a new link"}
              </button>
              {resent && <Alert variant="info" className="mt-4 text-left">{resent}</Alert>}
            </>
          ) : (
            <>
              <p className="mt-6 text-sm text-ink-soft">Sign in, then ask for a new link from this page.</p>
              <Link href={`/login?next=${encodeURIComponent(`/verify-email${token ? `?token=${token}` : ""}`)}`} className={`mt-6 ${s.submit}`}>
                Sign in
              </Link>
            </>
          )}
        </div>
      )}
    </AuthShell>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <VerifyEmailContent />
    </Suspense>
  );
}
