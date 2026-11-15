"use client";

import { useEffect } from "react";

/**
 * Last-resort error page, shown only when the root layout itself fails. It replaces the whole document,
 * so the site's stylesheet, fonts and navigation may not be available: everything here is inline.
 * Same look as the other error pages: plum background, big headline, orange button.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const font = "'Bricolage Grotesque','Segoe UI',Helvetica,Arial,sans-serif";
  const button: React.CSSProperties = {
    display: "inline-block",
    minHeight: 44,
    padding: "12px 24px",
    borderRadius: 12,
    fontFamily: font,
    fontSize: 16,
    fontWeight: 700,
    textDecoration: "none",
    cursor: "pointer",
    border: 0,
  };

  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", background: "linear-gradient(#3A0B3D, #231924)", color: "#fff", fontFamily: font }}>
        <main style={{ maxWidth: 720, margin: "0 auto", padding: "80px 24px" }}>
          <p style={{ margin: 0, color: "#FF6600", fontSize: 14, fontWeight: 600, letterSpacing: "0.18em", textTransform: "uppercase" }}>
            ScolarNav
          </p>
          <p aria-hidden="true" style={{ margin: "12px 0 0", fontSize: "clamp(5rem, 18vw, 10rem)", fontWeight: 700, lineHeight: 0.85, letterSpacing: "-0.04em" }}>
            Oops<span style={{ color: "#FF6600" }}>.</span>
          </p>
          <h1 style={{ margin: "28px 0 0", fontSize: "clamp(1.9rem, 5vw, 3rem)", lineHeight: 1.15 }}>ScolarNav couldn&apos;t load</h1>
          <p style={{ margin: "16px 0 0", maxWidth: 560, fontSize: 18, lineHeight: 1.6, color: "rgba(255,255,255,0.85)" }}>
            Something went wrong on our side. Nothing you saved has been lost. Try again in a moment.
          </p>
          {error.digest && (
            <p style={{ margin: "12px 0 0", fontSize: 14, color: "rgba(255,255,255,0.6)" }}>
              Reference: <span style={{ fontFamily: "Consolas, Menlo, monospace" }}>{error.digest}</span>
            </p>
          )}
          <div style={{ marginTop: 32, display: "flex", flexWrap: "wrap", gap: 12 }}>
            <button type="button" onClick={reset} style={{ ...button, background: "#FF6600", color: "#fff" }}>
              Try again
            </button>
            {/* A plain link: the app's router may be what failed. */}
            <a href="/" style={{ ...button, background: "transparent", color: "#fff", boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.7)" }}>
              Back to home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
