"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { api } from "@/lib/client";
import { ApiError } from "@/lib/errors";
import type { Category } from "@/lib/types";
import { ConfirmDialog, errMessage, Field, useAction, useToast } from "./ui";

export interface ProductRecord { id: string; sku: string; name: string; description: string; category_id: string | null; price_cents: number; stock: number; condition: string; status: string; featured: boolean; source_component: string | null; rebuild_story: string | null; specs: Record<string, string>; images: { url: string; alt: string }[] }

export function ProductForm({ product, categories }: { product?: ProductRecord; categories: Category[] }) {
  const router = useRouter(); const toast = useToast();
  const { busy, run } = useAction();
  const [err, setErr] = useState<ApiError | null>(null);
  const e = (f: string) => err?.field(f);
  const specsText = Object.entries(product?.specs ?? {}).map(([k, v]) => `${k}: ${v}`).join("\n");

  const submit = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    const specs: Record<string, string> = {};
    String(f.get("specs") ?? "").split("\n").forEach((l) => { const i = l.indexOf(":"); if (i > 0 && l.slice(i + 1).trim()) specs[l.slice(0, i).trim()] = l.slice(i + 1).trim(); });
    const name = String(f.get("name") ?? "").trim();
    const images = String(f.get("images") ?? "").split("\n").map((u) => u.trim()).filter(Boolean).map((url) => ({ url, alt: name }));
    const price = Number(f.get("price"));
    const body = {
      sku: String(f.get("sku") ?? "").trim(), name, description: String(f.get("description") ?? ""), categoryId: (f.get("categoryId") as string) || null,
      priceCents: Number.isFinite(price) ? Math.round(price * 100) : -1, stock: Number(f.get("stock")), condition: f.get("condition"), status: f.get("status"), featured: f.get("featured") === "on",
      sourceComponent: String(f.get("sourceComponent") ?? "").trim() || null, rebuildStory: String(f.get("rebuildStory") ?? "").trim() || null, specs, images,
    };
    run(async () => {
      setErr(null);
      try {
        if (product) { await api(`admin/products/${product.id}`, { method: "PATCH", body }); toast("Product saved."); router.refresh(); }
        else { await api("admin/products", { method: "POST", body }); toast("Product created."); router.push("/products"); router.refresh(); }
      } catch (x) { setErr(x as ApiError); window.scrollTo({ top: 0, behavior: "smooth" }); }
    });
  };

  return (
    <form onSubmit={submit} className="max-w-3xl space-y-6" noValidate>
      {err && <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{err.details.length ? "Please fix the highlighted fields." : err.message}</div>}
      <section className="card space-y-4 p-5"><h2 className="font-semibold">Basic information</h2>
        <Field label="Name" error={e("name")}>{(p) => <input {...p} name="name" required defaultValue={product?.name} className="input" />}</Field>
        <Field label="Description" error={e("description")}>{(p) => <textarea {...p} name="description" rows={4} defaultValue={product?.description} className="input" />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category" error={e("categoryId")}>{(p) => <select {...p} name="categoryId" defaultValue={product?.category_id ?? ""} className="input"><option value="">No category</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}</Field>
          <Field label="Condition" error={e("condition")}>{(p) => <select {...p} name="condition" defaultValue={product?.condition ?? "rebuilt"} className="input"><option value="refurbished">Refurbished</option><option value="rebuilt">Rebuilt</option><option value="upcycled">Upcycled</option></select>}</Field>
        </div>
      </section>
      <section className="card space-y-4 p-5"><h2 className="font-semibold">Pricing and inventory</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Price (USD)" error={e("priceCents")}>{(p) => <input {...p} name="price" type="number" min="0" step="0.01" required defaultValue={product ? (product.price_cents / 100).toFixed(2) : ""} className="input" />}</Field>
          <Field label="Stock" error={e("stock")}>{(p) => <input {...p} name="stock" type="number" min="0" step="1" required defaultValue={product?.stock ?? 0} className="input" />}</Field>
          <Field label="SKU" error={e("sku")}>{(p) => <input {...p} name="sku" required defaultValue={product?.sku} className="input" />}</Field>
        </div>
      </section>
      <section className="card space-y-4 p-5"><h2 className="font-semibold">Images</h2>
        <Field label="Image URLs" error={e("images") ?? err?.details.find((d) => d.field.startsWith("images"))?.message} hint="One https URL per line; the first is the main image. File upload isn't available yet.">{(p) => <textarea {...p} name="images" rows={3} defaultValue={product?.images.map((i) => i.url).join("\n")} className="input font-mono text-xs" placeholder="https://…" />}</Field>
      </section>
      <section className="card space-y-4 p-5"><h2 className="font-semibold">Details</h2>
        <Field label="Made from (source component)">{(p) => <input {...p} name="sourceComponent" defaultValue={product?.source_component ?? ""} className="input" />}</Field>
        <Field label="Rebuild story">{(p) => <textarea {...p} name="rebuildStory" rows={3} defaultValue={product?.rebuild_story ?? ""} className="input" />}</Field>
        <Field label="Specifications" hint="One per line as “Name: value”." error={e("specs")}>{(p) => <textarea {...p} name="specs" rows={4} defaultValue={specsText} className="input font-mono text-xs" placeholder={"CPU: Core i5\nRAM: 16 GB"} />}</Field>
      </section>
      <section className="card space-y-4 p-5"><h2 className="font-semibold">Publishing</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Status" hint="Only active products appear in the store." error={e("status")}>{(p) => <select {...p} name="status" defaultValue={product?.status ?? "draft"} className="input"><option value="draft">Draft</option><option value="active">Active</option><option value="archived">Archived</option></select>}</Field>
          <label className="flex items-center gap-2 pt-7 text-sm"><input type="checkbox" name="featured" defaultChecked={product?.featured} className="h-4 w-4" /> Featured on the home page</label>
        </div>
      </section>
      <div className="flex gap-3"><button className="btn-primary" disabled={busy}>{busy ? "Saving…" : product ? "Save changes" : "Create product"}</button><Link href="/products" className="btn-secondary">Cancel</Link></div>
    </form>
  );
}

export function StockAdjust({ id }: { id: string }) {
  const router = useRouter(); const toast = useToast(); const { busy, run } = useAction();
  return (
    <form className="card flex flex-wrap items-end gap-3 p-5" onSubmit={(ev) => { ev.preventDefault(); const f = new FormData(ev.currentTarget); const form = ev.currentTarget; run(async () => { try { await api(`admin/products/${id}/stock`, { method: "POST", body: { delta: Number(f.get("delta")), reason: f.get("reason") ?? "" } }); toast("Stock adjusted and logged."); form.reset(); router.refresh(); } catch (x) { toast(errMessage(x), "error"); } }); }}>
      <div><label htmlFor="delta" className="label">Adjust stock by</label><input id="delta" name="delta" type="number" step="1" required className="input w-32" placeholder="+5 or -2" /></div>
      <div className="min-w-[12rem] flex-1"><label htmlFor="reason" className="label">Reason (audit log)</label><input id="reason" name="reason" maxLength={200} className="input" placeholder="e.g. new batch received" /></div>
      <button className="btn-secondary" disabled={busy}>Apply</button>
    </form>
  );
}

export function ProductRowActions({ id, name, status }: { id: string; name: string; status: string }) {
  const router = useRouter(); const toast = useToast(); const { busy, run } = useAction();
  const [open, setOpen] = useState(false);
  return (
    <div className="flex justify-end gap-2">
      <Link href={`/products/${id}`} className="btn-secondary btn-sm">Edit</Link>
      {status !== "archived" && <button className="btn-secondary btn-sm" onClick={() => setOpen(true)}>Archive</button>}
      <ConfirmDialog open={open} danger busy={busy} title="Archive this product?" confirmLabel="Archive" message={<>“{name}” will be hidden from the store and removed from customers&apos; carts. Past orders keep it. You can re-activate it by editing the product.</>} onCancel={() => setOpen(false)}
        onConfirm={() => run(async () => { try { await api(`admin/products/${id}`, { method: "DELETE" }); toast("Product archived."); setOpen(false); router.refresh(); } catch (x) { toast(errMessage(x), "error"); setOpen(false); } })} />
    </div>
  );
}
