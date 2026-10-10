import { NextRequest, NextResponse } from "next/server";
import { COOKIE } from "@/lib/config";

// UX gate only: sends visitors without a session to the login page. The API remains the real authorization boundary.
export function middleware(req: NextRequest) {
  if (!req.cookies.get(COOKIE)) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(req.nextUrl.pathname + req.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}
export const config = { matcher: ["/account/:path*", "/checkout", "/cart"] };
