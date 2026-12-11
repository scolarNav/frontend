"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ChevronDown, Gift } from "lucide-react";
import type { CredentialResponse } from "@react-oauth/google";
import TurnstileWidget, { turnstileEnabled } from "@/components/TurnstileWidget";
import { AuthHeading, AuthShell, GoogleButton, OrDivider, PasswordField, authStyles } from "@/components/AuthShell";
import { useAuth } from "@/lib/auth-context";
import { ApiError, api, isEarlyAccessError } from "@/lib/api";
import { EarlyAccessNotice, WaitlistConfirmation, useInviteOnly } from "@/components/EarlyAccess";
import { COUNTRIES } from "@/lib/countries";
import { NIGERIAN_STATES, isNigeria } from "@/lib/states";
import { readGeoCountry } from "@/lib/geo";
import { Alert } from "@/components/ui/States";

const TONE = "dark" as const;

function RegisterContent() {
  const { register, googleLogin } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next");
  const refCode = searchParams.get("ref")?.toUpperCase().trim() || "";
  const s = authStyles(TONE);

  // The API stores one full name; the form asks for first and last and joins them.
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [country, setCountry] = useState("");
  // Nigeria: one of the 37 from a list (required). Elsewhere: optional free text.
  const [state, setState] = useState("");
  const nigeria = isNigeria(country);
  // Pre-select where the visitor is browsing from (set by middleware); they can still change it. Billing uses
  // this country, so a visitor in Nigeria lands on Paystack and naira prices.
  useEffect(() => {
    const geo = readGeoCountry();
    if (geo && COUNTRIES.some((c) => c.code === geo)) setCountry((current) => current || geo);
  }, []);
  const [manualRef, setManualRef] = useState(refCode);
  const [showRefInput, setShowRefInput] = useState(!!refCode);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaKey, setCaptchaKey] = useState(0);
  const [referrerName, setReferrerName] = useState<string | null>(null);
  const inviteOnly = useInviteOnly();
  // Set when the API turned this sign-up away because the site is invite-only. Holds the email we'll write to.
  const [waitlisted, setWaitlisted] = useState<string | null>(null);

  useEffect(() => {
    if (!manualRef) { setReferrerName(null); return; }
    api
      .get<{ valid: boolean; referrerName: string }>(`/referral/validate/${manualRef}`, { auth: false })
      .then((d) => setReferrerName(d.referrerName))
      .catch(() => setReferrerName(null));
  }, [manualRef]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!country) {
      setError("Please select your country.");
      return;
    }
    if (nigeria && !state) {
      setError("Please select your state.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
      await register(fullName, email, password, country, manualRef || undefined, captchaToken, state.trim() || undefined);
      router.push(next || "/onboarding");
    } catch (err) {
      if (isEarlyAccessError(err)) { setWaitlisted(email); return; }
      setError(err instanceof ApiError ? err.message : "Couldn't create your account. Please try again.");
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
      const { isNew, user } = await googleLogin(response.credential, manualRef || undefined);
      router.push(next || (user.isCoach ? "/coaches/dashboard" : (isNew ? "/onboarding" : "/dashboard")));
    } catch (err) {
      if (isEarlyAccessError(err)) { setWaitlisted(""); return; }
      setError(err instanceof ApiError ? err.message : "Google sign-up failed. Please try again.");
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
      <AuthHeading tone={TONE} title="Create your account" subtitle="Enter your details to create your account." />

      {inviteOnly && <EarlyAccessNotice tone={TONE} />}

      {referrerName && (
        <div className="mt-6 flex gap-3 rounded-lg bg-white/10 p-4 text-sm text-white">
          <Gift size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          <p>
            <span className="font-semibold">{referrerName}</span> invited you to ScolarNav.
          </p>
        </div>
      )}

      <div className="mt-8">
        <GoogleButton
          tone={TONE}
          text="signup_with"
          onSuccess={handleGoogleSuccess}
          onError={() => setError("Google sign-up failed. Please try again.")}
        />
      </div>

      <OrDivider tone={TONE} />

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
          <div>
            <label htmlFor="reg-first" className={s.label}>First name</label>
            <input id="reg-first" required autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} className={s.input} placeholder="e.g. John" />
          </div>
          <div>
            <label htmlFor="reg-last" className={s.label}>Last name</label>
            <input id="reg-last" required autoComplete="family-name" value={lastName} onChange={(e) => setLastName(e.target.value)} className={s.input} placeholder="e.g. Francisco" />
          </div>
        </div>

        <div>
          <label htmlFor="reg-email" className={s.label}>Email</label>
          <input
            id="reg-email"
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
          <label htmlFor="reg-password" className={s.label}>Password</label>
          <PasswordField tone={TONE} id="reg-password" value={password} onChange={setPassword} autoComplete="new-password" minLength={8} describedBy="reg-password-help" />
          <p id="reg-password-help" className={s.help}>Must be at least 8 characters.</p>
        </div>

        <div>
          <label htmlFor="reg-country" className={s.label}>Country</label>
          <div className="relative">
            <select
              id="reg-country"
              required
              autoComplete="country"
              value={country}
              onChange={(e) => {
                setCountry(e.target.value);
                setState("");
              }}
              aria-describedby="reg-country-help"
              style={{ colorScheme: "dark" }}
              className={`${s.input} appearance-none pr-12 ${country ? "" : "text-white/45"}`}
            >
              <option value="">Select your country</option>
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>{c.name}</option>
              ))}
            </select>
            <ChevronDown size={20} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-white/70" aria-hidden="true" />
          </div>
          <p id="reg-country-help" className={s.help}>Used to tailor payment options and local context.</p>
        </div>

        {country && (
          <div>
            {nigeria ? (
              <>
                <label htmlFor="reg-state" className={s.label}>State</label>
                <div className="relative">
                  <select
                    id="reg-state"
                    required
                    autoComplete="address-level1"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    aria-describedby="reg-state-help"
                    style={{ colorScheme: "dark" }}
                    className={`${s.input} appearance-none pr-12 ${state ? "" : "text-white/45"}`}
                  >
                    <option value="">Select your state</option>
                    {NIGERIAN_STATES.map((name) => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </select>
                  <ChevronDown size={20} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-white/70" aria-hidden="true" />
                </div>
              </>
            ) : (
              <>
                <label htmlFor="reg-state" className={s.label}>
                  State, province or region <span className="font-normal text-white/60">(optional)</span>
                </label>
                <input
                  id="reg-state"
                  type="text"
                  autoComplete="address-level1"
                  maxLength={60}
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  aria-describedby="reg-state-help"
                  className={s.input}
                />
              </>
            )}
            <p id="reg-state-help" className={s.help}>Helps us show scholarships for where you live, including state-government awards.</p>
          </div>
        )}

        {!showRefInput ? (
          <button type="button" onClick={() => setShowRefInput(true)} className="min-h-touch text-left text-sm text-white/80 underline underline-offset-2 hover:text-white">
            Have a referral code?
          </button>
        ) : (
          <div>
            <label htmlFor="reg-ref" className={s.label}>
              Referral code <span className="text-white/55">(optional)</span>
            </label>
            <input
              id="reg-ref"
              value={manualRef}
              onChange={(e) => setManualRef(e.target.value.toUpperCase().trim())}
              className={`${s.input} tracking-widest`}
              placeholder="e.g. ABC12345"
              maxLength={12}
            />
            {referrerName && <p className={s.help}>Referred by {referrerName}.</p>}
          </div>
        )}

        <TurnstileWidget onToken={setCaptchaToken} resetKey={captchaKey} />

        {error && <Alert variant="danger">{error}</Alert>}

        <button type="submit" disabled={submitting || (turnstileEnabled && !captchaToken)} aria-busy={submitting} className={s.submit}>
          {submitting ? "Signing up..." : "Sign up"}
        </button>
        <p className="text-center text-sm text-white/75">
          By signing up, you agree to our{" "}
          <Link href="/terms" className={s.link}>Terms and conditions</Link> and{" "}
          <Link href="/privacy" className={s.link}>Privacy policy</Link>.
        </p>
      </form>

      <p className="mt-6 text-center text-sm text-white/75">
        Already have an account?{" "}
        <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className={s.link}>
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterContent />
    </Suspense>
  );
}
