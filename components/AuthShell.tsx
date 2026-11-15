"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { GoogleLogin, type CredentialResponse } from "@react-oauth/google";

export type AuthTone = "dark" | "light";

/**
 * Sign-in, sign-up and password pages: plum fading to near-black, the white logo, then one card.
 * Sign-up uses the dark card; sign-in and the password pages use the light one.
 */
export function AuthShell({ tone, children }: { tone: AuthTone; children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center bg-plum bg-gradient-to-b from-plum to-[#231924] px-4 pb-16 pt-10 sm:pt-14">
      <Link href="/" aria-label="ScolarNav home" className="focus-visible:outline-white">
        <Image src="/logo/logo-white.png" alt="" width={205} height={54} priority className="h-11 w-auto" />
      </Link>
      <div
        className={`mt-8 w-full max-w-lg rounded-2xl p-6 shadow-overlay sm:p-10 ${
          tone === "dark" ? "surface-coal" : "bg-white text-ink"
        }`}
      >
        {children}
      </div>
    </div>
  );
}

export function AuthHeading({ tone, title, subtitle }: { tone: AuthTone; title: string; subtitle: string }) {
  return (
    <div className="text-center font-hero">
      <h1 className={`text-2xl font-normal sm:text-3xl ${tone === "dark" ? "text-white" : "text-ink"}`}>{title}</h1>
      <p className={`mt-2 text-sm ${tone === "dark" ? "text-white/75" : "text-ink-soft"}`}>{subtitle}</p>
    </div>
  );
}

/** Class strings shared by every field on an auth card. */
export function authStyles(tone: AuthTone) {
  const dark = tone === "dark";
  return {
    label: `mb-2 block text-sm ${dark ? "text-white/90" : "text-ink"}`,
    input: `block w-full min-h-touch rounded-lg border-0 px-4 py-3.5 text-base outline-none ring-1 ring-inset transition-shadow focus:ring-2 ${
      dark
        ? "surface-coal-field ring-transparent placeholder:text-white/45 focus:ring-white/70"
        : "surface-fog text-ink ring-transparent placeholder:text-slate focus:ring-plum"
    }`,
    help: `mt-2 text-sm ${dark ? "text-white/65" : "text-slate"}`,
    divider: dark ? "bg-white/15" : "bg-rule",
    dividerText: dark ? "text-white/65" : "text-slate",
    link: dark ? "font-semibold text-white underline-offset-2 hover:underline" : "font-semibold text-brand-deep underline-offset-2 hover:underline",
    submit: `flex min-h-touch w-full items-center justify-center rounded-lg px-5 py-3.5 font-button text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
      dark ? "bg-white text-ink hover:bg-white/90 focus-visible:outline-white" : "btn-coal"
    }`,
  };
}

export function OrDivider({ tone }: { tone: AuthTone }) {
  const s = authStyles(tone);
  return (
    <div className="my-6 flex items-center gap-4" aria-hidden="true">
      <span className={`h-px flex-1 ${s.divider}`} />
      <span className={`text-xs ${s.dividerText}`}>Or</span>
      <span className={`h-px flex-1 ${s.divider}`} />
    </div>
  );
}

/** Password input with a show/hide toggle. */
export function PasswordField({
  tone,
  id,
  value,
  onChange,
  autoComplete,
  placeholder = "Enter your password",
  minLength,
  describedBy,
}: {
  tone: AuthTone;
  id: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: "current-password" | "new-password";
  placeholder?: string;
  minLength?: number;
  describedBy?: string;
}) {
  const [visible, setVisible] = useState(false);
  const s = authStyles(tone);
  return (
    <div className="relative">
      <input
        id={id}
        type={visible ? "text" : "password"}
        required
        minLength={minLength}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-describedby={describedBy}
        className={`${s.input} pr-14`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        className={`absolute inset-y-0 right-1 my-auto flex h-11 w-11 items-center justify-center rounded-md transition-colors ${
          tone === "dark" ? "text-white/70 hover:text-white focus-visible:outline-white" : "text-slate hover:text-ink"
        }`}
      >
        {visible ? <Eye size={20} aria-hidden="true" /> : <EyeOff size={20} aria-hidden="true" />}
      </button>
    </div>
  );
}

/**
 * Google's own sign-in button (it has to be, to return an ID token), sized to the card. Google caps the
 * button at 400px and needs a pixel width, so the container is measured.
 */
export function GoogleButton({
  tone,
  text,
  onSuccess,
  onError,
}: {
  tone: AuthTone;
  text: "signin_with" | "signup_with" | "continue_with";
  onSuccess: (r: CredentialResponse) => void;
  onError: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setWidth(Math.max(200, Math.min(400, Math.floor(el.clientWidth))));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} className="flex min-h-touch justify-center">
      <GoogleLogin
        key={width}
        onSuccess={onSuccess}
        onError={onError}
        theme={tone === "dark" ? "filled_black" : "outline"}
        size="large"
        shape="rectangular"
        width={String(width)}
        text={text}
      />
    </div>
  );
}
