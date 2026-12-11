"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { readGeoCountry } from "@/lib/geo";

/**
 * First-party, cookieless page-view tracking. Sends one hit per page to our own API and, when the page is left,
 * how many seconds it was visible. No cookie or local identifier is set and nothing goes to a third party, so no
 * consent banner is needed for it (see the privacy policy). Reports are on the admin Analytics tab.
 *
 * Not counted: admin pages, automated browsers, browsers that opted out from the admin page, and anything that
 * isn't the live site (unless NEXT_PUBLIC_ANALYTICS_DEV=true).
 */

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";
export const NO_TRACK_KEY = "scholarnav_no_track";

function enabled(): boolean {
  if (typeof window === "undefined") return false;
  if ((navigator as Navigator & { webdriver?: boolean }).webdriver) return false;
  try {
    if (localStorage.getItem(NO_TRACK_KEY) === "1") return false;
  } catch {
    // Storage blocked: still count the visit.
  }
  const live = /(^|\.)scolarnav\.com$/i.test(window.location.hostname);
  return live || process.env.NEXT_PUBLIC_ANALYTICS_DEV === "true";
}

function send(path: string, payload: Record<string, unknown>): Promise<Response | null> {
  // text/plain keeps this a "simple" request: no CORS preflight, and keepalive lets it finish as the tab closes.
  return fetch(`${API}/analytics/${path}`, {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => null);
}

type Place = { city: string; region: string };
const NO_PLACE: Place = { city: "", region: "" };
let placeLookup: Promise<Place> | null = null;

/**
 * Approximate city and region from our own /api/geo (Vercel's IP lookup). Asked once per page load and kept only in
 * memory. Each page view waits at most 1.5 s for it, so a slow lookup never costs the visit itself.
 */
function visitorPlace(): Promise<Place> {
  if (!placeLookup) {
    placeLookup = fetch("/api/geo", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : NO_PLACE))
      .then((d: Partial<Place>) => ({
        city: typeof d?.city === "string" ? d.city.slice(0, 80) : "",
        region: typeof d?.region === "string" ? d.region.slice(0, 3) : "",
      }))
      .catch(() => NO_PLACE);
  }
  return Promise.race([placeLookup, new Promise<Place>((resolve) => setTimeout(() => resolve(NO_PLACE), 1500))]);
}

export default function Analytics() {
  const pathname = usePathname();
  const first = useRef(true);
  const current = useRef<{ id: string | null; visibleMs: number; since: number | null }>({ id: null, visibleMs: 0, since: null });

  // Report the visible time of the page being left.
  const flush = () => {
    const c = current.current;
    const total = c.visibleMs + (c.since ? Date.now() - c.since : 0);
    if (c.id && total >= 1000) send("engage", { id: c.id, s: Math.round(total / 1000) });
  };

  useEffect(() => {
    if (!pathname || !enabled() || pathname.startsWith("/admin")) return;

    flush();
    const visible = document.visibilityState === "visible";
    current.current = { id: null, visibleMs: 0, since: visible ? Date.now() : null };

    const params = new URLSearchParams(window.location.search);
    let signedIn = false;
    try {
      signedIn = !!localStorage.getItem("ScolarNav_token");
    } catch {}
    const hit = {
      p: pathname,
      // The referrer only means something for the first page; later pages are moves within the site.
      r: first.current ? document.referrer : "",
      us: params.get("utm_source") ?? params.get("ref_source") ?? undefined,
      um: params.get("utm_medium") ?? undefined,
      uc: params.get("utm_campaign") ?? undefined,
      c: readGeoCountry(),
      a: signedIn,
    };
    first.current = false;
    const mine = current.current;
    visitorPlace()
      .then((place) => send("collect", { ...hit, ci: place.city || undefined, rg: place.region || undefined }))
      .then((r) => (r && r.ok ? r.json() : null))
      .then((d: { id?: string | null } | null) => {
        if (d?.id && current.current === mine) mine.id = d.id;
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  useEffect(() => {
    const onVisibility = () => {
      const c = current.current;
      if (document.visibilityState === "hidden") {
        if (c.since) c.visibleMs += Date.now() - c.since;
        c.since = null;
        // The tab may never come back (phones kill background tabs), so report now; the server keeps the maximum.
        if (c.id && c.visibleMs >= 1000) send("engage", { id: c.id, s: Math.round(c.visibleMs / 1000) });
      } else if (!c.since) {
        c.since = Date.now();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  return null;
}
