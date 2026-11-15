import { NextRequest, NextResponse } from "next/server";
import { API_URL } from "@/lib/site";

/**
 * One-click unsubscribe (RFC 8058). Optional emails carry
 *   List-Unsubscribe: <https://www.scolarnav.com/api/unsubscribe?token=…>
 *   List-Unsubscribe-Post: List-Unsubscribe=One-Click
 * Gmail, Outlook and Apple Mail POST here when someone taps "Unsubscribe" next to the sender. The token is
 * signed by the API, which does the actual change; this route only forwards it. A GET (older clients,
 * or a pasted link) goes to the normal unsubscribe page.
 */
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  if (!token) return NextResponse.json({ error: "Missing token." }, { status: 400 });
  try {
    const res = await fetch(`${API_URL}/notifications/one-click?token=${encodeURIComponent(token)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
      cache: "no-store",
    });
    return NextResponse.json(res.ok ? { ok: true } : { error: "Could not unsubscribe." }, { status: res.ok ? 200 : res.status });
  } catch {
    return NextResponse.json({ error: "Could not reach the server." }, { status: 502 });
  }
}

export function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  return NextResponse.redirect(new URL(`/unsubscribe?token=${encodeURIComponent(token)}`, req.url));
}
