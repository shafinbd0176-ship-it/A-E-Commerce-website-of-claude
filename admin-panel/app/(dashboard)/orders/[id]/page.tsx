import type { Metadata } from "next";
import Link from "next/link";
import { OrderStatusActions } from "@/components/AdminActions";
import { LoadError, PageHeader } from "@/components/page";
import { OrderStatusBadge, PaymentBadge } from "@/components/StatusBadge";
import { EmptyState } from "@/components/ui";
import { formatCents, formatDateTime } from "@/lib/format";
import { tryApi } from "@/lib/server";
import type { OrderDetail } from "@/lib/types";

export const metadata: Metadata = { title: "Order" };
export default async function OrderPage({ params }: { params: { id: string } }) {
  const r = await tryApi<{ data: OrderDetail }>(`admin/orders/${encodeURIComponent(params.id)}`);
  if (!r.ok) return r.status === 404 || r.status === 400 ? <EmptyState title="Order not found" action={{ href: "/orders", label: "Back to orders" }} /> : <LoadError r={r} />;
  const o = r.data.data, a = o.shipping_address;
  return (
    <>
      <PageHeader title={`Order #${o.order_number}`} sub={`Placed ${formatDateTime(o.created_at)}`} actions={<div className="flex items-center gap-3"><OrderStatusBadge status={o.status} /><Link href="/orders" className="btn-secondary">Back</Link></div>} />
      <section className="card mb-6 p-5"><h2 className="mb-3 font-semibold">Update status</h2><OrderStatusActions id={o.id} status={o.status} /></section>
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <section className="card divide-y divide-slate-100" aria-label="Items">
          {o.items.map((i, n) => <div key={n} className="flex justify-between gap-3 p-4 text-sm"><span>{i.name} <span className="text-slate-500">× {i.quantity} @ {formatCents(i.unit_price_cents)}</span></span><b>{formatCents(i.unit_price_cents * i.quantity)}</b></div>)}
          <dl className="space-y-1 p-4 text-sm"><div className="flex justify-between"><dt className="text-slate-600">Subtotal</dt><dd>{formatCents(o.subtotal_cents)}</dd></div><div className="flex justify-between"><dt className="text-slate-600">Shipping</dt><dd>{o.shipping_cents ? formatCents(o.shipping_cents) : "Free"}</dd></div><div className="flex justify-between text-base font-bold"><dt>Total</dt><dd>{formatCents(o.total_cents)}</dd></div></dl>
        </section>
        <div className="space-y-4">
          <section className="card p-4 text-sm"><h2 className="mb-1 font-semibold">Customer</h2>{o.customer ? <Link href={`/customers/${o.customer.id}`} className="text-brand hover:underline">{o.customer.name}</Link> : "Unknown"}<br /><span className="text-slate-500">{o.customer?.email}</span></section>
          <section className="card p-4 text-sm"><h2 className="mb-1 font-semibold">Ship to</h2>{a.fullName}<br />{a.line1}<br />{a.city}{a.region ? `, ${a.region}` : ""} {a.postalCode}<br />{a.phone}{a.notes && <><br /><span className="text-slate-500">Notes: {a.notes}</span></>}</section>
          <section className="card p-4 text-sm"><h2 className="mb-2 font-semibold">Payments</h2>{o.payments.length === 0 ? "No payment recorded." : o.payments.map((p, n) => <div key={n} className="mb-2 flex flex-wrap items-center justify-between gap-2"><span>{p.provider === "cod" ? "Cash on delivery" : p.provider}</span><PaymentBadge status={p.status} sandbox={p.is_sandbox} /><b>{formatCents(p.amount_cents)}</b></div>)}</section>
        </div>
      </div>
    </>
  );
}
