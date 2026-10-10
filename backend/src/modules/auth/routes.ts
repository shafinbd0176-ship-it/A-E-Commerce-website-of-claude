import { Router } from "express";
import bcrypt from "bcryptjs";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { pool } from "../../database/pool";
import { authenticate, signToken } from "../../middleware/auth";
import { HttpError } from "../../utils/errors";
import { asyncHandler, parse } from "../../utils/http";

export const authRouter = Router();
const limiter = rateLimit({ windowMs: 10 * 60_000, limit: 20, standardHeaders: true, legacyHeaders: false,
  message: { error: { code: "rate_limited", message: "Too many attempts. Please wait a few minutes." } } });

const email = z.string().trim().toLowerCase().email("Enter a valid email address.");
const registerBody = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(100),
  email,
  password: z.string().min(8, "Use at least 8 characters.").max(128),
});
// Used to keep response time similar whether or not the email exists.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12);

authRouter.post("/register", limiter, asyncHandler(async (req, res) => {
  const b = parse(registerBody, req.body);
  const hash = await bcrypt.hash(b.password, 12);
  const { rows } = await pool.query(
    "INSERT INTO users (email,password_hash,name) VALUES ($1,$2,$3) ON CONFLICT (email) DO NOTHING RETURNING id,email,name,role",
    [b.email, hash, b.name]);
  if (!rows[0]) throw new HttpError(409, "An account with this email already exists.", "email_taken");
  res.status(201).json({ token: signToken(rows[0].id), user: rows[0] });
}));

authRouter.post("/login", limiter, asyncHandler(async (req, res) => {
  const b = parse(z.object({ email, password: z.string().min(1).max(128) }), req.body);
  const { rows } = await pool.query("SELECT id,email,name,role,status,password_hash FROM users WHERE email=$1", [b.email]);
  const u = rows[0];
  const ok = await bcrypt.compare(b.password, u?.password_hash ?? DUMMY_HASH);
  if (!u || !ok) throw new HttpError(401, "Email or password is incorrect.", "invalid_credentials");
  if (u.status !== "active") throw new HttpError(403, "This account has been disabled. Please contact support.", "account_disabled");
  res.json({ token: signToken(u.id), user: { id: u.id, email: u.email, name: u.name, role: u.role } });
}));

authRouter.get("/me", authenticate, (req, res) => { res.json({ user: req.user }); });
// Tokens are stateless; logout is the client discarding its token. A server-side denylist (Redis) is a future extension.
