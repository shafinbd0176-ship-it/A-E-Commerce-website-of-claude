import { ErrorRequestHandler, RequestHandler } from "express";
import { HttpError } from "../utils/errors";

export const notFoundHandler: RequestHandler = (_req, res) =>
  res.status(404).json({ error: { code: "not_found", message: "Route not found." } });

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
    return;
  }
  const pg = err as { code?: string };
  if (pg.code === "23505") { res.status(409).json({ error: { code: "conflict", message: "That value is already in use." } }); return; }
  if (pg.code === "22P02") { res.status(400).json({ error: { code: "bad_request", message: "Invalid identifier." } }); return; }
  if ((err as { type?: string }).type === "entity.parse.failed") {
    res.status(400).json({ error: { code: "bad_json", message: "Request body is not valid JSON." } });
    return;
  }
  // Log details server-side only; never send stack traces or internals to clients.
  console.error(JSON.stringify({ level: "error", method: req.method, path: req.path, message: err?.message, stack: err?.stack }));
  res.status(500).json({ error: { code: "internal_error", message: "Something went wrong. Please try again." } });
  return;
};
