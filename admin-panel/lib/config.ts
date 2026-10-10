// Server-side configuration. API_URL is never exposed to the browser.
export const API_URL = (process.env.API_URL ?? "http://localhost:4000/api").replace(/\/$/, "");
export const COOKIE = "sl_admin_session"; // distinct from the storefront cookie: localhost cookies are shared across ports
export const MAX_AGE = 60 * 60 * 12;
/** Only staff accounts may sign in here; customers are refused before any cookie is set. */
export const LOGIN_ROLES: string[] | null = ["admin", "super_admin"];
/** The browser may only reach the admin API and the session check through the proxy. The API still enforces roles. */
export const proxyAllowed = (p: string) => p.startsWith("admin/") || p === "auth/me";
