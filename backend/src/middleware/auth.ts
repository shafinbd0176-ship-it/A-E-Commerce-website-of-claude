import { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { pool } from "../database/pool";
import { HttpError } from "../utils/errors";
import { asyncHandler } from "../utils/http";

export type Role = "customer" | "admin" | "super_admin";
export interface AuthUser { id: string; email: string; name: string; role: Role }
declare global { namespace Express { interface Request { user?: AuthUser } } }

export const signToken = (userId: string) => jwt.sign({ sub: userId }, env.JWT_SECRET, { expiresIn: "12h" });

/**
 * Verifies the bearer token, then re-reads the user from the database so a disabled
 * account or changed role takes effect immediately instead of when the token expires.
 */
export const authenticate: RequestHandler = asyncHandler(async (req, _res, next) => {
  const h = req.headers.authorization;
  if (!h?.startsWith("Bearer ")) throw new HttpError(401, "Please log in to continue.", "unauthenticated");
  let sub: string;
  try { sub = (jwt.verify(h.slice(7), env.JWT_SECRET) as { sub: string }).sub; }
  catch { throw new HttpError(401, "Your session has expired. Please log in again.", "unauthenticated"); }
  const { rows } = await pool.query("SELECT id,email,name,role,status FROM users WHERE id=$1", [sub]);
  const u = rows[0];
  if (!u || u.status !== "active") throw new HttpError(401, "This account is not available.", "unauthenticated");
  req.user = { id: u.id, email: u.email, name: u.name, role: u.role };
  next();
});

export const requireRole = (...roles: Role[]): RequestHandler => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return next(new HttpError(403, "You don't have permission to do that.", "forbidden"));
  next();
};
export const adminOnly = [authenticate, requireRole("admin", "super_admin")];
