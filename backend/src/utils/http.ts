import { NextFunction, Request, RequestHandler, Response } from "express";
import { z, ZodTypeAny } from "zod";
import { HttpError } from "./errors";

export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => { fn(req, res, next).catch(next); };

export function parse<S extends ZodTypeAny>(schema: S, data: unknown): z.infer<S> {
  const r = schema.safeParse(data);
  if (!r.success) {
    throw new HttpError(400, "Please check the highlighted fields.", "validation_error",
      r.error.issues.map((i) => ({ field: i.path.join("."), message: i.message })));
  }
  return r.data;
}

export const paging = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export const pageMeta = (page: number, pageSize: number, total: number) =>
  ({ page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) });

export const uuid = z.string().uuid();
export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
