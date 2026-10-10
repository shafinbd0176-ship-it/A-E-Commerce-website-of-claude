"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/client";
import { formatCents } from "@/lib/format";
import type { Cart } from "@/lib/types";
import { ProductImage } from "./product";
import { EmptyState, errMessage, useAction, useToast } from "./ui";

export function CartView({ initial }: { initial: Cart }) {
  const [cart, setCart] = useState(initial);
  const { busy, run } = useAction();
  const toast = useToast();
  const router = useRouter();

  const setQty = (productId: string, quantity: number) => run(async () => {
    try {
      const r = await api<{ data: Cart }>(`cart/items/${productId}`, { method: "PUT", body: { quantity } });
      setCart(r.data); router.refresh();
    } catch (e) { toast(errMessage(e), "error"); }
  });

  if (cart.items.length === 0) return <EmptyState icon={<ShoppingCart className="h-8 w-8" />} title="Your cart is empty" text="Explore our products to get started." action={{ href: "/products", label: "Browse products" }} />;
  const blocked = cart.items.some((i) => !i.available);
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
      <ul className="card divide-y divide-slate-100">
        {cart.items.map((i) => (
          <li key={i.product_id} className="flex gap-4 p-4">
            <Link href={`/products/${i.slug}`} className="h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-slate-100"><ProductImage src={i.image_url} alt={i.name} /></Link>
            <div className="flex flex-1 flex-col">
              <div className="flex justify-between gap-3"><Link href={`/products/${i.slug}`} className="font-semibold hover:text-brand">{i.name}</Link><span className="font-semibold">{formatCents(i.price_cents * i.quantity)}</span></div>
              <p className="text-sm text-slate-500">{formatCents(i.price_cents)} each</p>
              {!i.available && <p role="alert" className="mt-1 text-sm text-red-700">{i.status !== "active" ? "No longer available. Remove it to continue." : `Only ${i.stock} in stock. Reduce the quantity to continue.`}</p>}
              <div className="mt-auto flex items-center gap-3 pt-2">
                <div className="flex items-center rounded-lg border border-slate-300" role="group" aria-label={`Quantity for ${i.name}`}>
                  <button className="p-2 disabled:opacity-40" disabled={busy} onClick={() => setQty(i.product_id, i.quantity - 1)} aria-label="Decrease quantity"><Minus className="h-4 w-4" aria-hidden /></button>
                  <span className="min-w-8 text-center text-sm" aria-live="polite">{i.quantity}</span>
                  <button className="p-2 disabled:opacity-40" disabled={busy || i.quantity >= i.stock} onClick={() => setQty(i.product_id, i.quantity + 1)} aria-label="Increase quantity"><Plus className="h-4 w-4" aria-hidden /></button>
                </div>
                <button className="flex items-center gap-1 text-sm text-slate-600 hover:text-red-600" disabled={busy} onClick={() => setQty(i.product_id, 0)}><Trash2 className="h-4 w-4" aria-hidden />Remove</button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <OrderSummary cart={cart} action={blocked ? <button className="btn-primary w-full" disabled>Resolve cart issues to continue</button> : <Link href="/checkout" className="btn-primary w-full">Checkout</Link>} />
    </div>
  );
}

export function OrderSummary({ cart, action }: { cart: Cart; action?: React.ReactNode }) {
  return (
    <aside className="card h-fit space-y-3 p-5" aria-label="Order summary">
      <h2 className="text-lg font-semibold">Order summary</h2>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between"><dt className="text-slate-600">Subtotal</dt><dd>{formatCents(cart.subtotalCents)}</dd></div>
        <div className="flex justify-between"><dt className="text-slate-600">Shipping</dt><dd>{cart.shippingCents ? formatCents(cart.shippingCents) : "Free"}</dd></div>
        <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-bold"><dt>Total</dt><dd>{formatCents(cart.totalCents)}</dd></div>
      </dl>
      <p className="text-xs text-slate-500">Totals are calculated by the store at checkout.</p>
      {action}
    </aside>
  );
}
