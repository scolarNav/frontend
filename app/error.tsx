"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import ErrorScreen from "@/components/ErrorScreen";
import { siteConfig } from "@/lib/site";

/**
 * Route-level error boundary (any page that throws while rendering). Plain words, a retry that
 * re-renders the page, a way home, and a reference the student can send to support.
 */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const ref = error.digest;
  // The page address is only known in the browser, so the email link is filled in after mounting.
  const [page, setPage] = useState("");
  useEffect(() => setPage(window.location.href), []);
  const mail = `mailto:${siteConfig.supportEmail}?subject=${encodeURIComponent("Problem on ScolarNav")}&body=${encodeURIComponent(
    `Hi ScolarNav team,\n\nA page stopped working for me.\n\nPage: ${page}\n${ref ? `Reference: ${ref}\n` : ""}\nWhat I was doing:\n`
  )}`;

  return (
    <ErrorScreen
      eyebrow="Something went wrong"
      code={
        <>
          Oops<span className="text-brand">.</span>
        </>
      }
      title="This page hit a snag"
      body={
        <>
          <p>It&apos;s on our side, not yours. Nothing you saved has been lost. Try again, and if it keeps happening, let us know.</p>
          {ref && <p className="mt-3 text-sm text-white/60">Reference: <span className="font-mono">{ref}</span></p>}
        </>
      }
      actions={
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={reset} className="btn-brand rounded-xl px-6 text-base">
            <RotateCcw size={18} aria-hidden="true" />
            Try again
          </button>
          <Link href="/" className="btn-outline-light rounded-xl px-6 text-base">Back to home</Link>
          <a href={mail} className="inline-flex min-h-touch items-center px-2 text-sm font-semibold text-white/85 underline-offset-4 hover:text-white hover:underline focus-visible:outline-white">
            Report this problem
          </a>
        </div>
      }
    />
  );
}
