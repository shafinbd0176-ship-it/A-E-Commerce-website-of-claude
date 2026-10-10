"use client";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { api } from "@/lib/client";
import { ApiError } from "@/lib/errors";
import type { Address, Cart } from "@/lib/types";
import { OrderSummary } from "./CartView";
import { Badge, Field, useAction } from "./ui";

export function CheckoutForm({ cart, addresses, userName }: { cart: Cart; addresses: Address[]; userName: string }) {
  const router = useRouter();
  const { busy, run } = useAction();
  const [addrId, setAddrId] = useState<string>(addresses.find((a) => a.is_default)?.id ?? addresses[0]?.id ?? "new");
  const [method, setMethod] = useState<"card" | "cod">("card");
  const [err, setErr] = useState<ApiError | null>(null);

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    run(async () => {
      setErr(null);
      try {
        let addressId = addrId;
        if (addrId === "new") {
          const body = { fullName: f.get("fullName"), phone: f.get("phone"), line1: f.get("line1"), city: f.get("city"), region: f.get("region") || null, postalCode: f.get("postalCode"), notes: f.get("notes") || null, isDefault: f.get("save") === "on" };
          if (f.get("save") === "on") addressId = (await api<{ data: Address }>("addresses", { method: "POST", body })).data.id;
          else return placeOrder({ address: body }, f);
        }
        await placeOrder({ addressId }, f);
      } catch (e) { setErr(e as ApiError); if ((e as ApiError).status === 409) router.refresh(); }
    });
  };
  async function placeOrder(where: object, f: FormData) {
    const r = await api<{ data: { id: string } }>("orders", { method: "POST", body: { ...where, paymentMethod: method, ...(method === "card" && f.get("decline") === "on" && { paymentToken: "tok_fail" }) } });
    router.push(`/account/orders/${r.data.id}?placed=1`); router.refresh();
  }

  const blocked = cart.items.length === 0 || cart.items.some((i) => !i.available);
  return (
    <form onSubmit={submit} className="grid gap-8 lg:grid-cols-[1fr_22rem]" noValidate>
      <div className="space-y-6">
        {err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{err.status === 402 ? `Payment failed: ${err.message} Your cart is unchanged and nothing was charged.` : err.message}</p>}
        <fieldset className="card space-y-4 p-5"><legend className="px-1 text-lg font-semibold">Delivery address</legend>
          {addresses.map((a) => (
            <label key={a.id} className="flex cursor-pointer gap-3 rounded-lg border border-slate-200 p-3 has-[:checked]:border-brand has-[:checked]:bg-brand-soft">
              <input type="radio" name="addr" checked={addrId === a.id} onChange={() => setAddrId(a.id)} className="mt-1" />
              <span className="text-sm"><b>{a.full_name}</b>{a.is_default && <> <Badge tone="info">Default</Badge></>}<br />{a.line1}, {a.city} {a.postal_code}<br />{a.phone}</span>
            </label>
          ))}
          <label className="flex cursor-pointer gap-3 rounded-lg border border-slate-200 p-3 has-[:checked]:border-brand"><input type="radio" name="addr" checked={addrId === "new"} onChange={() => setAddrId("new")} /><span className="text-sm font-medium">Use a new address</span></label>
          {addrId === "new" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" error={err?.field("address.fullName")}>{(p) => <input {...p} name="fullName" required defaultValue={userName} className="input" autoComplete="name" />}</Field>
              <Field label="Phone" error={err?.field("address.phone") ?? err?.field("phone")}>{(p) => <input {...p} name="phone" required className="input" autoComplete="tel" />}</Field>
              <div className="sm:col-span-2"><Field label="Address" error={err?.field("address.line1") ?? err?.field("line1")}>{(p) => <input {...p} name="line1" required className="input" autoComplete="address-line1" />}</Field></div>
              <Field label="City" error={err?.field("address.city") ?? err?.field("city")}>{(p) => <input {...p} name="city" required className="input" autoComplete="address-level2" />}</Field>
              <Field label="Region / state (optional)">{(p) => <input {...p} name="region" className="input" />}</Field>
              <Field label="Postal code" error={err?.field("address.postalCode") ?? err?.field("postalCode")}>{(p) => <input {...p} name="postalCode" required className="input" autoComplete="postal-code" />}</Field>
              <Field label="Delivery notes (optional)">{(p) => <input {...p} name="notes" className="input" />}</Field>
              <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="save" defaultChecked /> Save this address for next time</label>
            </div>
          )}
        </fieldset>

        <fieldset className="card space-y-3 p-5"><legend className="px-1 text-lg font-semibold">Payment</legend>
          <div className="flex items-start gap-2 rounded-lg bg-violet-50 p-3 text-sm text-violet-900 ring-1 ring-violet-200"><Badge tone="sandbox">SANDBOX</Badge><span>Payments are in test mode. <b>No real money is charged</b> and no card details are collected.</span></div>
          <label className="flex cursor-pointer gap-3 rounded-lg border border-slate-200 p-3 has-[:checked]:border-brand has-[:checked]:bg-brand-soft"><input type="radio" name="pm" checked={method === "card"} onChange={() => setMethod("card")} /><span className="text-sm"><b>Card (sandbox)</b><br />Simulated payment, marked as test on your order.</span></label>
          <label className="flex cursor-pointer gap-3 rounded-lg border border-slate-200 p-3 has-[:checked]:border-brand has-[:checked]:bg-brand-soft"><input type="radio" name="pm" checked={method === "cod"} onChange={() => setMethod("cod")} /><span className="text-sm"><b>Cash on delivery</b><br />Payment stays pending until the order is delivered.</span></label>
          {method === "card" && <details className="text-sm text-slate-600"><summary className="cursor-pointer">Sandbox test options</summary><label className="mt-2 flex items-center gap-2"><input type="checkbox" name="decline" /> Simulate a declined payment</label></details>}
        </fieldset>
      </div>
      <OrderSummary cart={cart} action={<button className="btn-primary w-full" disabled={busy || blocked}>{busy ? "Placing order…" : "Place order"}</button>} />
    </form>
  );
}
