import type { Metadata } from "next";
import Link from "next/link";
import { Filters, LoadError, PageHeader, Td, TableCard, Th } from "@/components/page";
import { OrderStatusBadge, PaymentBadge } from "@/components/StatusBadge";
import { EmptyState, Pagination } from "@/components/ui";
import { formatCents, formatDateTime } from "@/lib/format";
import { one, SP } from "@/lib/params";
import { tryApi } from "@/lib/server";
import type { OrderRow, Paged } from "@/lib/types";

export const metadata: Metadata = { title: "Orders" };
export default async function Orders({ searchParams }: { searchParams: SP }) {
  const f = { q: one(searchParams.q), status: one(searchParams.status), page: one(searchParams.page) ?? "1" };
  const qs = new URLSearchParams({ page: f.page, pageSize: "15" }); if (f.q) qs.set("q", f.q); if (f.status) qs.set("status", f.status);
  const r = await tryApi<Paged<OrderRow>>(`admin/orders?${qs}`);
  return (
    <>
      <PageHeader title="Orders" />
      <Filters action="/orders">
        <div><label htmlFor="q" className="label">Search</label><input id="q" name="q" defaultValue={f.q} className="input w-56" placeholder="Order #, name or email" /></div>
        <div><label htmlFor="status" className="label">Status</label><select id="status" name="status" defaultValue={f.status ?? ""} className="input"><option value="">All</option>{["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"].map((s) => <option key={s} value={s}>{s}</option>)}</select></div>
      </Filters>
      {!r.ok ? <LoadError r={r} /> : r.data.data.length === 0 ? <EmptyState title="No orders found" text="Orders placed in the store will appear here." /> : (<>
        <TableCard><thead><tr><Th>Order</Th><Th>Customer</Th><Th>Placed</Th><Th>Total</Th><Th>Payment</Th><Th>Status</Th></tr></thead>
          <tbody>{r.data.data.map((o) => <tr key={o.id} className="hover:bg-slate-50"><Td><Link href={`/orders/${o.id}`} className="font-medium text-brand hover:underline">#{o.order_number}</Link></Td><Td>{o.customer}<p className="text-xs text-slate-500">{o.email}</p></Td><Td className="text-slate-500">{formatDateTime(o.created_at)}</Td><Td>{formatCents(o.total_cents)}</Td><Td>{o.payment_status ? <PaymentBadge status={o.payment_status} /> : "None"}</Td><Td><OrderStatusBadge status={o.status} /></Td></tr>)}</tbody></TableCard>
        <Pagination page={r.data.meta.page} totalPages={r.data.meta.totalPages} basePath="/orders" params={{ q: f.q, status: f.status }} />
      </>)}
    </>
  );
}
