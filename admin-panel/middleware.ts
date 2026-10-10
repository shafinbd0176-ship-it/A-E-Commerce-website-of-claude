import { NextRequest, NextResponse } from "next/server";
import { COOKIE } from "@/lib/config";

// UX gate: visitors without a session go to the login page. The API enforces roles on every request.
export function middleware(req: NextRequest) {
  if (!req.cookies.get(COOKIE)) {
    const url = req.nextUrl.clone();
    url.pathname = "/login"; url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}
export const config = { matcher: ["/((?!login|api|_next|favicon.ico).*)"] };
