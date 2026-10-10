import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { json, sameOrigin } from "@/lib/bff";
import { API_URL, COOKIE, proxyAllowed } from "@/lib/config";

async function handle(req: NextRequest, { params }: { params: { path: string[] } }) {
  const path = params.path.join("/");
  if (!proxyAllowed(path)) return json(404, "not_found", "Route not found.");
  if (req.method !== "GET" && !sameOrigin(req)) return json(403, "bad_origin", "Cross-site request blocked.");
  const token = cookies().get(COOKIE)?.value;
  const body = req.method === "GET" ? undefined : (await req.text()) || undefined;
  let r: Response;
  try {
    r = await fetch(`${API_URL}/${path}${req.nextUrl.search}`, {
      method: req.method,
      headers: { ...(token && { authorization: `Bearer ${token}` }), ...(body && { "content-type": "application/json" }) },
      body, cache: "no-store",
    });
  } catch {
    return json(502, "upstream_unavailable", "We can't reach the SecondLife API right now. Please try again shortly.");
  }
  const text = await r.text();
  const res = new NextResponse(text || null, { status: r.status, headers: text ? { "content-type": r.headers.get("content-type") ?? "application/json" } : undefined });
  if (r.status === 401 && token) res.cookies.delete(COOKIE); // expired/invalid session
  return res;
}
export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
