import { NextResponse, type NextRequest } from "next/server";

/**
 * GET /api/geo -> { city, region }: the visitor's approximate city and ISO 3166-2 region code ("Port Harcourt", "RI")
 * from Vercel's IP lookup headers. The analytics tracker asks once per page load and sends the answer with the page
 * view, so city statistics need no cookie and nothing is stored on the device. Empty strings when unknown (and always
 * in local development, which has no such headers; `?city=` and `?region=` stand in for testing).
 */
export const runtime = "edge";
export const dynamic = "force-dynamic";

const CITY_RE = /^[\p{L}\p{M}][\p{L}\p{M} .'’-]{0,79}$/u;

function read(v: string | null | undefined): string {
  if (!v) return "";
  try {
    return decodeURIComponent(v).trim();
  } catch {
    return v.trim();
  }
}

export function GET(req: NextRequest) {
  const geo = (req as NextRequest & { geo?: { city?: string; region?: string } }).geo;
  const q = req.nextUrl.searchParams;
  const dev = process.env.NODE_ENV !== "production";
  const cityRaw = (dev && read(q.get("city"))) || read(geo?.city) || read(req.headers.get("x-vercel-ip-city"));
  const regionRaw = (dev && read(q.get("region"))) || read(geo?.region) || read(req.headers.get("x-vercel-ip-country-region"));
  const city = CITY_RE.test(cityRaw) ? cityRaw : "";
  const region = city && /^[A-Za-z0-9]{1,3}$/.test(regionRaw) ? regionRaw.toUpperCase() : "";
  // Per visitor: never cache in a browser or CDN.
  return NextResponse.json({ city, region }, { headers: { "Cache-Control": "private, no-store" } });
}
