"use client";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { api } from "@/lib/client";
import { ApiError } from "@/lib/errors";
import type { Address } from "@/lib/types";
import { Badge, ConfirmDialog, errMessage, Field, useAction, useToast } from "./ui";

export function Addresses({ initial }: { initial: Address[] }) {
  const [list, setList] = useState(initial);
  const [del, setDel] = useState<Address | null>(null);
  const [err, setErr] = useState<ApiError | null>(null);
  const { busy, run } = useAction();
  const toast = useToast(); const router = useRouter();

  const add = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form);
    run(async () => {
      setErr(null);
      try {
        const r = await api<{ data: Address }>("addresses", { method: "POST", body: { fullName: f.get("fullName"), phone: f.get("phone"), line1: f.get("line1"), city: f.get("city"), region: f.get("region") || null, postalCode: f.get("postalCode"), notes: f.get("notes") || null, isDefault: f.get("isDefault") === "on" } });
        setList((l) => [r.data, ...(r.data.is_default ? l.map((x) => ({ ...x, is_default: false })) : l)]);
        form.reset(); toast("Address saved."); router.refresh();
      } catch (e) { setErr(e as ApiError); }
    });
  };
  const remove = () => run(async () => {
    if (!del) return;
    try { await api(`addresses/${del.id}`, { method: "DELETE" }); setList((l) => l.filter((x) => x.id !== del.id)); toast("Address deleted."); }
    catch (e) { toast(errMessage(e), "error"); }
    setDel(null);
  });

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <section aria-label="Saved addresses">
        {list.length === 0 ? <p className="card p-5 text-sm text-slate-600">No saved addresses yet. Add one to speed up checkout.</p> : (
          <ul className="space-y-3">{list.map((a) => (
            <li key={a.id} className="card flex justify-between gap-3 p-4 text-sm"><div><b>{a.full_name}</b> {a.is_default && <Badge tone="info">Default</Badge>}<br />{a.line1}<br />{a.city}{a.region ? `, ${a.region}` : ""} {a.postal_code}<br />{a.phone}</div><button className="btn-secondary btn-sm h-fit" onClick={() => setDel(a)}>Delete</button></li>
          ))}</ul>
        )}
        <p className="mt-3 text-xs text-slate-500">To change an address, add the new one and delete the old one.</p>
      </section>
      <form onSubmit={add} className="card h-fit space-y-4 p-5" noValidate>
        <h2 className="text-lg font-semibold">Add an address</h2>
        {err && !err.details.length && <p role="alert" className="text-sm text-red-700">{err.message}</p>}
        <Field label="Full name" error={err?.field("fullName")}>{(p) => <input {...p} name="fullName" required className="input" autoComplete="name" />}</Field>
        <Field label="Phone" error={err?.field("phone")}>{(p) => <input {...p} name="phone" required className="input" autoComplete="tel" />}</Field>
        <Field label="Address" error={err?.field("line1")}>{(p) => <input {...p} name="line1" required className="input" autoComplete="address-line1" />}</Field>
        <div className="grid grid-cols-2 gap-3"><Field label="City" error={err?.field("city")}>{(p) => <input {...p} name="city" required className="input" />}</Field><Field label="Region (optional)">{(p) => <input {...p} name="region" className="input" />}</Field></div>
        <div className="grid grid-cols-2 gap-3"><Field label="Postal code" error={err?.field("postalCode")}>{(p) => <input {...p} name="postalCode" required className="input" />}</Field><Field label="Notes (optional)">{(p) => <input {...p} name="notes" className="input" />}</Field></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isDefault" /> Make this my default address</label>
        <button className="btn-primary" disabled={busy}>{busy ? "Saving…" : "Save address"}</button>
      </form>
      <ConfirmDialog open={!!del} danger busy={busy} title="Delete this address?" message={del ? `${del.line1}, ${del.city}. Past orders keep their delivery details.` : ""} confirmLabel="Delete" onCancel={() => setDel(null)} onConfirm={remove} />
    </div>
  );
}
