"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import type { Category } from "@/lib/types";
import { ConfirmDialog, EmptyState, errMessage, useAction, useToast } from "./ui";

export function Categories({ list }: { list: Category[] }) {
  const router = useRouter(); const toast = useToast(); const { busy, run } = useAction();
  const [edit, setEdit] = useState<string | null>(null);
  const [del, setDel] = useState<Category | null>(null);
  const call = (fn: () => Promise<unknown>, ok: string) => run(async () => { try { await fn(); toast(ok); router.refresh(); return true; } catch (e) { toast(errMessage(e), "error"); } });
  return (
    <div className="grid max-w-4xl gap-6 md:grid-cols-[1fr_18rem]">
      <section>
        {list.length === 0 ? <EmptyState title="No categories yet" text="Create a category to organise products." /> : (
          <ul className="card divide-y divide-slate-100">{list.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 p-3 text-sm">
              {edit === c.id ? (
                <form className="flex flex-1 gap-2" onSubmit={async (ev) => { ev.preventDefault(); const n = String(new FormData(ev.currentTarget).get("name")); if (await call(() => api(`admin/categories/${c.id}`, { method: "PATCH", body: { name: n } }), "Category renamed.")) setEdit(null); }}>
                  <label className="sr-only" htmlFor={`e-${c.id}`}>Category name</label><input id={`e-${c.id}`} name="name" defaultValue={c.name} required maxLength={60} className="input" autoFocus />
                  <button className="btn-primary btn-sm" disabled={busy}>Save</button><button type="button" className="btn-secondary btn-sm" onClick={() => setEdit(null)}>Cancel</button>
                </form>
              ) : (<><div><b>{c.name}</b> <span className="text-slate-500">· {c.product_count} active product{c.product_count === 1 ? "" : "s"}</span></div><div className="flex gap-2"><button className="btn-secondary btn-sm" onClick={() => setEdit(c.id)}>Rename</button><button className="btn-secondary btn-sm" onClick={() => setDel(c)}>Delete</button></div></>)}
            </li>))}</ul>
        )}
      </section>
      <form className="card h-fit space-y-3 p-5" onSubmit={async (ev) => { ev.preventDefault(); const form = ev.currentTarget; const n = String(new FormData(form).get("name")); if (await call(() => api("admin/categories", { method: "POST", body: { name: n } }), "Category created.")) form.reset(); }}>
        <h2 className="font-semibold">New category</h2>
        <div><label htmlFor="nc" className="label">Name</label><input id="nc" name="name" required maxLength={60} className="input" /></div>
        <button className="btn-primary w-full" disabled={busy}>Create</button>
      </form>
      <ConfirmDialog open={!!del} danger busy={busy} title="Delete this category?" confirmLabel="Delete" message={del ? <>“{del.name}” will be deleted. Products in it stay in the store but become uncategorised.</> : ""} onCancel={() => setDel(null)}
        onConfirm={async () => { if (del) await call(() => api(`admin/categories/${del.id}`, { method: "DELETE" }), "Category deleted."); setDel(null); }} />
    </div>
  );
}
