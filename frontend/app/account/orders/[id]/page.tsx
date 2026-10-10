import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CancelOrder, ReviewForm } from "@/components/OrderActions";
import { OrderStatusBadge, PaymentBadge } from "@/components/StatusBadge";
import { ErrorState } from "@/components/ui";
import { ApiError } from "@/lib/errors";
import { formatCents, formatDateTime } from "@/lib/format";
import { one, SP } from "@/lib/params";
import { apiServer } from "@/lib/server";
import type { OrderDetail } from "@/lib/types";

export const metadata: Metadata = { title: "Order details" };
const STEPS = ["pending", "confirmed", "processing", "shipped", "delivered"];

export default async function OrderPage({ params, searchParams }: { params: { id: string }; searchParams: SP }) {
  let o: OrderDetail;
  try { o = (await apiServer<{ data: OrderDetail }>(`orders/${encodeURIComponent(params.id)}`)).data; }
  catch (e) { if (e instanceof ApiError && (e.status === 404 || e.status === 400)) notFound(); return <ErrorState message={(e as Error).message} />; }
  const a = o.shipping_address, idx = STEPS.indexOf(o.status), pay = o.payments[0];
  return (
    <div className="space-y-6">
      {one(searchParams.placed) && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
          <p className="font-semibold">Order #{o.order_number} placed.</p>
          <p className="text-sm">{pay?.is_sandbox ? "This was a sandbox (test) payment, so no real money was charged." : pay?.provider === "cod" ? "You'll pay when your order is delivered." : "Thank you for your order."}</p>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><Link href="/account/orders" className="text-sm text-slate-500 hover:text-brand">← Orders</Link><h1 className="text-3xl font-bold">Order #{o.order_number}</h1><p className="text-sm text-slate-500">Placed {formatDateTime(o.created_at)}</p></div>
        <div className="flex items-center gap-3"><OrderStatusBadge status={o.status} />{o.status === "pending" && <CancelOrder orderId={o.id} />}</div>
      </div>

      {o.status !== "cancelled" && (
        <ol className="grid grid-cols-5 gap-1 text-center text-xs" aria-label="Order progress">
          {STEPS.map((s, i) => <li key={s} aria-current={i === idx ? "step" : undefined} className={`rounded-lg px-1 py-2 capitalize ${i <= idx ? "bg-brand text-white" : "bg-slate-200 text-slate-600"}`}>{s}</li>)}
        </ol>
      )}

      <section className="card divide-y divide-slate-100" aria-label="Items">
        {o.items.map((i, n) => (
          <div key={n} className="p-4">
            <div className="flex justify-between gap-3 text-sm"><span>{i.name} × {i.quantity}</span><b>{formatCents(i.unit_price_cents * i.quantity)}</b></div>
            {o.status === "delivered" && i.product_id && <ReviewForm productId={i.product_id} name={i.name} />}
          </div>
        ))}
        <dl className="space-y-1 p-4 text-sm"><div className="flex justify-between"><dt className="text-slate-600">Subtotal</dt><dd>{formatCents(o.subtotal_cents)}</dd></div><div className="flex justify-between"><dt className="text-slate-600">Shipping</dt><dd>{o.shipping_cents ? formatCents(o.shipping_cents) : "Free"}</dd></div><div className="flex justify-between text-base font-bold"><dt>Total</dt><dd>{formatCents(o.total_cents)}</dd></div></dl>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="card p-4 text-sm"><h2 className="mb-1 font-semibold">Delivery address</h2>{a.fullName}<br />{a.line1}<br />{a.city}{a.region ? `, ${a.region}` : ""} {a.postalCode}<br />{a.phone}{a.notes && <><br /><span className="text-slate-500">Notes: {a.notes}</span></>}</section>
        <section className="card p-4 text-sm"><h2 className="mb-2 font-semibold">Payment</h2>{o.payments.length === 0 ? "No payment recorded." : o.payments.map((p, n) => <div key={n} className="mb-1 flex flex-wrap items-center justify-between gap-2"><span className="capitalize">{p.provider === "cod" ? "Cash on delivery" : p.provider}</span><PaymentBadge status={p.status} sandbox={p.is_sandbox} /><b>{formatCents(p.amount_cents)}</b></div>)}</section>
      </div>
    </div>
  );
}
