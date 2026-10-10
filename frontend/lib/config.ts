// Server-side configuration. API_URL is never exposed to the browser.
export const API_URL = (process.env.API_URL ?? "http://localhost:4000/api").replace(/\/$/, "");
export const COOKIE = "sl_session"; // distinct from the admin app's cookie: localhost cookies are shared across ports
export const MAX_AGE = 60 * 60 * 12; // matches the API's 12 h token lifetime
/** Roles allowed to sign in to this app (null = any). */
export const LOGIN_ROLES: string[] | null = null;
/** Which API paths the browser may reach through the proxy. The API still enforces authorization. */
export const proxyAllowed = (p: string) => !p.startsWith("admin");
