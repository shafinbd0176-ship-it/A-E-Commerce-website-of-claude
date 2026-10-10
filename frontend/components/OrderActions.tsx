"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { ConfirmDialog, errMessage, useAction, useToast } from "./ui";

export function CancelOrder({ orderId }: { orderId: string }) {
  const [open, setOpen] = useState(false);
  const { busy, run } = useAction();
  const toast = useToast(); const router = useRouter();
  return (
    <>
      <button className="btn-secondary" onClick={() => setOpen(true)}>Cancel order</button>
      <ConfirmDialog open={open} danger busy={busy} title="Cancel this order?" confirmLabel="Cancel order" message="Items will be returned to stock and any payment will be refunded. This can't be undone." onCancel={() => setOpen(false)}
        onConfirm={() => run(async () => { try { await api(`orders/${orderId}/cancel`, { method: "POST" }); toast("Order cancelled."); setOpen(false); router.refresh(); } catch (e) { toast(errMessage(e), "error"); setOpen(false); } })} />
    </>
  );
}

export function ReviewForm({ productId, name }: { productId: string; name: string }) {
  const [done, setDone] = useState(false);
  const { busy, run } = useAction();
  const toast = useToast();
  const [error, setError] = useState("");
  if (done) return <p className="text-sm text-emerald-700" role="status">Thanks, your review of {name} was submitted.</p>;
  return (
    <form className="mt-2 space-y-2 rounded-lg bg-slate-50 p-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); run(async () => { setError(""); try { await api(`reviews/products/${productId}`, { method: "POST", body: { rating: Number(f.get("rating")), body: f.get("body") } }); setDone(true); toast("Review submitted."); } catch (e) { setError(errMessage(e)); } }); }}>
      <p className="text-sm font-medium">Review {name}</p>
      <label className="sr-only" htmlFor={`r-${productId}`}>Rating</label>
      <select id={`r-${productId}`} name="rating" className="input w-40" defaultValue="5">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star{n > 1 ? "s" : ""}</option>)}</select>
      <label className="sr-only" htmlFor={`b-${productId}`}>Your review</label>
      <textarea id={`b-${productId}`} name="body" required rows={2} maxLength={2000} className="input" placeholder="What did you think?" />
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button className="btn-primary btn-sm" disabled={busy}>{busy ? "Submitting…" : "Submit review"}</button>
    </form>
  );
}
