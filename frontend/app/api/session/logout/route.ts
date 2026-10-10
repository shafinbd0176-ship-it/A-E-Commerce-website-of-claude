import { NextRequest, NextResponse } from "next/server";
import { json, sameOrigin } from "@/lib/bff";
import { COOKIE } from "@/lib/config";

// Tokens are stateless, so logging out removes the cookie. (The API has no server-side revocation yet.)
export function POST(req: NextRequest) {
  if (!sameOrigin(req)) return json(403, "bad_origin", "Cross-site request blocked.");
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(COOKIE);
  return res;
}
