import { NextRequest, NextResponse } from "next/server";
import { API_URL, COOKIE, LOGIN_ROLES, MAX_AGE } from "./config";

export const json = (status: number, code: string, message: string) => NextResponse.json({ error: { code, message } }, { status });
/** Rejects cross-site state-changing requests (defence in depth on top of SameSite=Lax). */
export function sameOrigin(req: NextRequest) {
  const o = req.headers.get("origin");
  if (!o) return true;
  try { return new URL(o).host === req.headers.get("host"); } catch { return false; }
}

export async function authRoute(req: NextRequest, path: "auth/login" | "auth/register") {
  if (!sameOrigin(req)) return json(403, "bad_origin", "Cross-site request blocked.");
  const body = await req.text();
  let r: Response;
  try { r = await fetch(`${API_URL}/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body, cache: "no-store" }); }
  catch { return json(502, "upstream_unavailable", "We can't reach the SecondLife API right now. Please try again shortly."); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) return NextResponse.json(data, { status: r.status });
  if (LOGIN_ROLES && !LOGIN_ROLES.includes(data.user.role)) return json(403, "forbidden", "This account does not have access to this area.");
  const res = NextResponse.json({ user: data.user });
  res.cookies.set(COOKIE, data.token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: MAX_AGE });
  return res;
}
