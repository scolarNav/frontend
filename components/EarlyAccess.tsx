"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Clock, MailCheck } from "lucide-react";
import { api } from "@/lib/api";
import type { AuthTone } from "@/components/AuthShell";

/** Whether the site is invite-only right now. Null until the API answers (and stays null if it can't be reached). */
export function useInviteOnly(): boolean | null {
  const [inviteOnly, setInviteOnly] = useState<boolean | null>(null);
  useEffect(() => {
    api
      .get<{ inviteOnly: boolean }>("/auth/access", { auth: false })
      .then((d) => setInviteOnly(d.inviteOnly))
      .catch(() => setInviteOnly(null));
  }, []);
  return inviteOnly;
}

/** Shown above the sign-up and login forms while the site is invite-only. */
export function EarlyAccessNotice({ tone }: { tone: AuthTone }) {
  const dark = tone === "dark";
  return (
    <div
      role="status"
      className={`mt-6 flex gap-3 rounded-lg p-4 text-sm ${dark ? "bg-white/10 text-white" : "bg-surface-2 text-ink"}`}
    >
      <Clock size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
      <p>
        ScolarNav is still being tested and only invited people can sign in for now. Enter your details anyway and
        we&apos;ll email you the day it opens.
      </p>
    </div>
  );
}

/** Replaces the form once the API has put this person on the waitlist. */
export function WaitlistConfirmation({ tone, email }: { tone: AuthTone; email?: string }) {
  const dark = tone === "dark";
  return (
    <div className="text-center" role="status">
      <span
        className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${
          dark ? "bg-white/10 text-white" : "bg-surface-2 text-ink"
        }`}
      >
        <MailCheck size={22} aria-hidden="true" />
      </span>
      <h1 className={`mt-4 font-hero text-2xl font-normal sm:text-3xl ${dark ? "text-white" : "text-ink"}`}>
        You&apos;re on the list
      </h1>
      <p className={`mx-auto mt-3 max-w-sm text-sm ${dark ? "text-white/75" : "text-ink-soft"}`}>
        ScolarNav isn&apos;t open to everyone yet. We&apos;ll email{" "}
        {email ? <span className={`font-semibold ${dark ? "text-white" : "text-ink"}`}>{email}</span> : "you"} as soon
        as it is, and you can sign in then.
      </p>
      <Link
        href="/"
        className={`mt-8 inline-flex min-h-touch items-center justify-center rounded-lg px-5 py-3 font-button text-sm font-semibold transition-colors ${
          dark ? "bg-white text-ink hover:bg-white/90 focus-visible:outline-white" : "btn-coal"
        }`}
      >
        Back to the home page
      </Link>
    </div>
  );
}
