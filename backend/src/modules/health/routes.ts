import { Router } from "express";
import { pool } from "../../database/pool";
import { asyncHandler } from "../../utils/http";

export const healthRouter = Router();
// Public liveness/readiness probe for load balancers and Docker. Reveals nothing beyond up/down.
healthRouter.get("/", asyncHandler(async (_req, res) => {
  try { await pool.query("SELECT 1"); res.json({ status: "ok" }); }
  catch { res.status(503).json({ status: "unavailable" }); }
}));
