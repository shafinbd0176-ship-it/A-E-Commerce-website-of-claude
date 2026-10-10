import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { API_URL, COOKIE } from "./config";
import { ApiError } from "./errors";
import type { User } from "./types";

/** Server-side API call (server components, route handlers). Adds the Bearer token from the HTTP-only cookie. */
export async function apiServer<T>(path: string, opts: { method?: string; body?: unknown; revalidate?: number } = {}): Promise<T> {
  const token = cookies().get(COOKIE)?.value;
  let res: Response;
  try {
    res = await fetch(`${API_URL}/${path.replace(/^\//, "")}`, {
      method: opts.method ?? "GET",
      headers: { ...(token && { authorization: `Bearer ${token}` }), ...(opts.body !== undefined && { "content-type": "application/json" }) },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      ...(opts.revalidate ? { next: { revalidate: opts.revalidate } } : { cache: "no-store" as const }),
    });
  } catch {
    throw new ApiError(0, "upstream_unavailable", "We can't reach the SecondLife API right now. Please try again shortly.");
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw ApiError.from(res.status, data);
  return data as T;
}

/** Current user from the API (null when logged out or the token is no longer valid). Cached per request. */
export const getUser = cache(async (): Promise<User | null> => {
  if (!cookies().get(COOKIE)?.value) return null;
  try { return (await apiServer<{ user: User }>("auth/me")).user; }
  catch (e) { if (e instanceof ApiError && e.status === 401) return null; return null; }
});

export async function requireUser(next: string): Promise<User> {
  const u = await getUser();
  if (!u) redirect(`/login?next=${encodeURIComponent(next)}`);
  return u;
}

export type Loaded<T> = { ok: true; data: T } | { ok: false; error: string; status: number };
/** Like apiServer but returns the failure instead of throwing, so pages can render an error state. */
export async function tryApi<T>(path: string): Promise<Loaded<T>> {
  try { return { ok: true, data: await apiServer<T>(path) }; }
  catch (e) { const err = e as ApiError; return { ok: false, error: err.message, status: err.status ?? 0 }; }
}
