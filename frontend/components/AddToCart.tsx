"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import type { Cart } from "@/lib/types";
import { errMessage, useAction, useToast } from "./ui";

export function AddToCart({ productId, stock }: { productId: string; stock: number }) {
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const { busy, run } = useAction();
  const toast = useToast();
  const router = useRouter();
  if (stock === 0) return <button className="btn-primary w-full sm:w-auto" disabled>Out of stock</button>;
  const max = Math.min(stock, 99);

  const add = () => run(async () => {
    try {
      // The API sets absolute quantities, so read the current cart line first and add to it.
      const cart = (await api<{ data: Cart }>("cart")).data;
      const existing = cart.items.find((i) => i.product_id === productId)?.quantity ?? 0;
      const next = Math.min(existing + qty, max);
      await api(`cart/items/${productId}`, { method: "PUT", body: { quantity: next } });
      setAdded(true);
      toast(next < existing + qty ? `Cart updated. Only ${stock} available.` : "Added to your cart.");
      router.refresh();
    } catch (e) { toast(errMessage(e), "error"); }
  });

  return (
    <div>
      <div className="flex flex-wrap items-end gap-3">
        <div><label htmlFor="qty" className="label">Quantity</label>
          <select id="qty" value={qty} onChange={(e) => setQty(+e.target.value)} className="input w-24">{Array.from({ length: Math.min(max, 10) }, (_, i) => i + 1).map((n) => <option key={n}>{n}</option>)}</select></div>
        <button className="btn-primary" onClick={add} disabled={busy}>{busy ? "Adding…" : "Add to cart"}</button>
      </div>
      {added && <p className="mt-3 text-sm text-emerald-700" role="status">In your cart. <Link href="/cart" className="font-medium underline">View cart</Link></p>}
    </div>
  );
}
