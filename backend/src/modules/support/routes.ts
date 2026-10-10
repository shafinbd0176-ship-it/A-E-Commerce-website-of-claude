import { Router } from "express";
import { z } from "zod";
import { pool, tx } from "../../database/pool";
import { adminOnly, authenticate } from "../../middleware/auth";
import { audit } from "../../middleware/audit";
import { notFound } from "../../utils/errors";
import { asyncHandler, pageMeta, paging, parse, uuid } from "../../utils/http";

export const supportRouter = Router();
export const adminSupportRouter = Router();
const msg = z.object({ body: z.string().trim().min(1, "Write a message.").max(3000) });

async function withMessages(tickets: { id: string }[]) {
  if (!tickets.length) return [];
  const ms = (await pool.query("SELECT ticket_id,is_staff,body,created_at FROM support_messages WHERE ticket_id=ANY($1) ORDER BY created_at", [tickets.map((t) => t.id)])).rows;
  return tickets.map((t) => ({ ...t, messages: ms.filter((m) => m.ticket_id === t.id) }));
}

supportRouter.use(authenticate);
supportRouter.post("/tickets", asyncHandler(async (req, res) => {
  const b = parse(msg.extend({ subject: z.string().trim().min(1, "Enter a subject.").max(150) }), req.body);
  const t = await tx(async (c) => {
    const t = (await c.query("INSERT INTO support_tickets (user_id,subject) VALUES ($1,$2) RETURNING id", [req.user!.id, b.subject])).rows[0];
    await c.query("INSERT INTO support_messages (ticket_id,sender_id,body) VALUES ($1,$2,$3)", [t.id, req.user!.id, b.body]);
    return t;
  });
  res.status(201).json({ data: t });
}));
supportRouter.get("/tickets", asyncHandler(async (req, res) => {
  const t = (await pool.query("SELECT id,subject,status,created_at,updated_at FROM support_tickets WHERE user_id=$1 ORDER BY updated_at DESC LIMIT 50", [req.user!.id])).rows;
  res.json({ data: await withMessages(t) });
}));
supportRouter.post("/tickets/:id/messages", asyncHandler(async (req, res) => {
  const id = parse(uuid, req.params.id), b = parse(msg, req.body);
  const t = (await pool.query("SELECT id FROM support_tickets WHERE id=$1 AND user_id=$2", [id, req.user!.id])).rows[0];
  if (!t) throw notFound("Ticket");
  await tx(async (c) => {
    await c.query("INSERT INTO support_messages (ticket_id,sender_id,body) VALUES ($1,$2,$3)", [id, req.user!.id, b.body]);
    await c.query("UPDATE support_tickets SET status='open', updated_at=now() WHERE id=$1", [id]);
  });
  res.status(201).json({ ok: true });
}));

adminSupportRouter.use(adminOnly);
adminSupportRouter.get("/tickets", asyncHandler(async (req, res) => {
  const q = parse(paging.extend({ status: z.enum(["open", "pending", "resolved"]).optional() }), req.query);
  const args: unknown[] = q.status ? [q.status] : [];
  const where = q.status ? "WHERE t.status=$1" : "";
  const total = (await pool.query(`SELECT count(*)::int n FROM support_tickets t ${where}`, args)).rows[0].n;
  const t = (await pool.query(
    `SELECT t.id,t.subject,t.status,t.created_at,t.updated_at,u.name AS customer,u.email FROM support_tickets t JOIN users u ON u.id=t.user_id
     ${where} ORDER BY t.updated_at DESC LIMIT ${q.pageSize} OFFSET ${(q.page - 1) * q.pageSize}`, args)).rows;
  res.json({ data: await withMessages(t), meta: pageMeta(q.page, q.pageSize, total) });
}));
adminSupportRouter.post("/tickets/:id/messages", asyncHandler(async (req, res) => {
  const id = parse(uuid, req.params.id), b = parse(msg, req.body);
  await tx(async (c) => {
    if (!(await c.query("SELECT 1 FROM support_tickets WHERE id=$1 FOR UPDATE", [id])).rowCount) throw notFound("Ticket");
    await c.query("INSERT INTO support_messages (ticket_id,sender_id,is_staff,body) VALUES ($1,$2,true,$3)", [id, req.user!.id, b.body]);
    await c.query("UPDATE support_tickets SET status='pending', updated_at=now() WHERE id=$1", [id]);
    await audit(c, req.user!.id, "support.reply", "ticket", id);
  });
  res.status(201).json({ ok: true });
}));
adminSupportRouter.patch("/tickets/:id", asyncHandler(async (req, res) => {
  const id = parse(uuid, req.params.id), b = parse(z.object({ status: z.enum(["open", "pending", "resolved"]) }), req.body);
  const r = await pool.query("UPDATE support_tickets SET status=$2, updated_at=now() WHERE id=$1", [id, b.status]);
  if (!r.rowCount) throw notFound("Ticket");
  await audit(pool, req.user!.id, "support.status", "ticket", id, b);
  res.json({ ok: true });
}));
