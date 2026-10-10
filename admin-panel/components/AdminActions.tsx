"use client";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { api } from "@/lib/client";
import { cap, formatDateTime } from "@/lib/format";
import type { OrderStatus, Ticket } from "@/lib/types";
import { Badge, ConfirmDialog, errMessage, useAction, useToast } from "./ui";

/** Mirrors the API's allowed transitions for button display only. The API enforces them. */
const NEXT: Record<OrderStatus, OrderStatus[]> = { pending: ["confirmed", "cancelled"], confirmed: ["processing", "cancelled"], processing: ["shipped", "cancelled"], shipped: ["delivered"], delivered: [], cancelled: [] };

export function OrderStatusActions({ id, status }: { id: string; status: OrderStatus }) {
  const router = useRouter(); const toast = useToast(); const { busy, run } = useAction();
  const [confirm, setConfirm] = useState<OrderStatus | null>(null);
  const go = (to: OrderStatus) => run(async () => {
    try { await api(`admin/orders/${id}/status`, { method: "PATCH", body: { status: to } }); toast(`Order marked ${to}.`); router.refresh(); }
    catch (e) { toast(errMessage(e), "error"); }
    setConfirm(null);
  });
  const next = NEXT[status];
  if (!next.length) return <p className="text-sm text-slate-500">This order is {status}; no further changes are possible.</p>;
  return (
    <div className="flex flex-wrap gap-2">
      {next.map((to) => <button key={to} disabled={busy} className={to === "cancelled" ? "btn-secondary text-red-700" : "btn-primary"} onClick={() => (to === "cancelled" || to === "delivered" ? setConfirm(to) : go(to))}>{to === "cancelled" ? "Cancel order" : `Mark ${to}`}</button>)}
      <ConfirmDialog open={confirm === "cancelled"} danger busy={busy} title="Cancel this order?" confirmLabel="Cancel order" message="Stock will be returned and any paid payment will be refunded (sandbox payments are test refunds). This can't be undone." onCancel={() => setConfirm(null)} onConfirm={() => go("cancelled")} />
      <ConfirmDialog open={confirm === "delivered"} busy={busy} title="Mark as delivered?" confirmLabel="Mark delivered" message="Cash-on-delivery payments will be recorded as paid. The order can no longer be cancelled." onCancel={() => setConfirm(null)} onConfirm={() => go("delivered")} />
    </div>
  );
}

export function CustomerActions({ id, name, status, role, isSuper }: { id: string; name: string; status: string; role: string; isSuper: boolean }) {
  const router = useRouter(); const toast = useToast(); const { busy, run } = useAction();
  const [confirm, setConfirm] = useState(false);
  const setStatus = (s: "active" | "disabled") => run(async () => { try { await api(`admin/customers/${id}/status`, { method: "PATCH", body: { status: s } }); toast(s === "disabled" ? "Account disabled." : "Account restored."); router.refresh(); } catch (e) { toast(errMessage(e), "error"); } setConfirm(false); });
  const setRole = (r: string) => run(async () => { try { await api(`admin/users/${id}/role`, { method: "PATCH", body: { role: r } }); toast("Role updated."); router.refresh(); } catch (e) { toast(errMessage(e), "error"); } });
  return (
    <div className="flex flex-wrap items-center gap-3">
      {status === "active" ? <button className="btn-secondary text-red-700" onClick={() => setConfirm(true)}>Disable account</button> : <button className="btn-primary" disabled={busy} onClick={() => setStatus("active")}>Restore account</button>}
      {isSuper && role !== "super_admin" && <label className="flex items-center gap-2 text-sm">Role <select className="input w-36" value={role} disabled={busy} onChange={(e) => setRole(e.target.value)}><option value="customer">Customer</option><option value="admin">Admin</option></select></label>}
      <ConfirmDialog open={confirm} danger busy={busy} title="Disable this account?" confirmLabel="Disable" message={<>{name} will be signed out and unable to log in until the account is restored. Their orders are kept.</>} onCancel={() => setConfirm(false)} onConfirm={() => setStatus("disabled")} />
    </div>
  );
}

export function RemoveReview({ id }: { id: string }) {
  const router = useRouter(); const toast = useToast(); const { busy, run } = useAction();
  const [open, setOpen] = useState(false);
  return (<>
    <button className="btn-secondary btn-sm" onClick={() => setOpen(true)}>Remove</button>
    <ConfirmDialog open={open} danger busy={busy} title="Remove this review?" confirmLabel="Remove" message="It will no longer be shown on the product page or counted in its rating." onCancel={() => setOpen(false)}
      onConfirm={() => run(async () => { try { await api(`admin/reviews/${id}`, { method: "DELETE" }); toast("Review removed."); router.refresh(); } catch (e) { toast(errMessage(e), "error"); } setOpen(false); })} />
  </>);
}

export function TicketThread({ t }: { t: Ticket }) {
  const router = useRouter(); const toast = useToast(); const { busy, run } = useAction();
  const reply = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault(); const form = ev.currentTarget; const body = new FormData(form).get("body");
    run(async () => { try { await api(`admin/support/tickets/${t.id}/messages`, { method: "POST", body: { body } }); form.reset(); toast("Reply sent."); router.refresh(); } catch (e) { toast(errMessage(e), "error"); } });
  };
  const setStatus = (status: string) => run(async () => { try { await api(`admin/support/tickets/${t.id}`, { method: "PATCH", body: { status } }); toast(`Marked ${status}.`); router.refresh(); } catch (e) { toast(errMessage(e), "error"); } });
  return (
    <article className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="font-semibold">{t.subject}</h2><p className="text-sm text-slate-500">{t.customer} · {t.email}</p></div><Badge tone={t.status === "resolved" ? "success" : t.status === "pending" ? "info" : "warn"}>{cap(t.status)}</Badge></div>
      <ul className="mt-3 space-y-2">{t.messages.map((m, i) => <li key={i} className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${m.is_staff ? "ml-auto bg-brand-soft" : "bg-slate-100"}`}><p className="whitespace-pre-line">{m.body}</p><p className="mt-1 text-[11px] text-slate-500">{m.is_staff ? "Staff" : "Customer"} · {formatDateTime(m.created_at)}</p></li>)}</ul>
      <form onSubmit={reply} className="mt-3 flex gap-2"><label htmlFor={`r-${t.id}`} className="sr-only">Reply</label><input id={`r-${t.id}`} name="body" required maxLength={3000} className="input" placeholder="Write a reply" /><button className="btn-primary" disabled={busy}>{busy ? "Sending…" : "Reply"}</button></form>
      <div className="mt-3 flex gap-2 text-xs">{(["open", "pending", "resolved"] as const).filter((s) => s !== t.status).map((s) => <button key={s} disabled={busy} className="btn-secondary btn-sm" onClick={() => setStatus(s)}>Mark {s}</button>)}</div>
    </article>
  );
}
