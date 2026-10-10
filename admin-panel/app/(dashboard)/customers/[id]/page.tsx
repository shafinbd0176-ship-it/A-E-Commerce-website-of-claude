import type { Metadata } from "next";
import Link from "next/link";
import { CustomerActions } from "@/components/AdminActions";
import { LoadError, PageHeader } from "@/components/page";
import { OrderStatusBadge } from "@/components/StatusBadge";
import { Badge, EmptyState } from "@/components/ui";
import { formatCents, formatDate } from "@/lib/format";
import { getUser, tryApi } from "@/lib/server";
import type { OrderStatus } from "@/lib/types";

export const metadata: Metadata = { title: "Customer" };
interface C { id: string; name: string; email: string; status: string; role: string; created_at: string; orders: { id: string; order_number: number; status: OrderStatus; total_cents: number; created_at: string }[] }
export default async function CustomerPage({ params }: { params: { id: string } }) {
  const [r, me] = await Promise.all([tryApi<{ data: C }>(`admin/customers/${encodeURIComponent(params.id)}`), getUser()]);
  if (!r.ok) return r.status === 404 || r.status === 400 ? <EmptyState title="Customer not found" action={{ href: "/customers", label: "Back to customers" }} /> : <LoadError r={r} />;
  const c = r.data.data, mine = me?.id === c.id;
  return (
    <>
      <PageHeader title={c.name} sub={c.email} actions={<Link href="/customers" className="btn-secondary">Back</Link>} />
      <section className="card mb-6 space-y-4 p-5">
        <dl className="flex flex-wrap gap-8 text-sm"><div><dt className="text-slate-500">Role</dt><dd className="font-medium capitalize">{c.role.replace("_", " ")}</dd></div><div><dt className="text-slate-500">Account</dt><dd>{c.status === "active" ? <Badge tone="success">Active</Badge> : <Badge tone="danger">Disabled</Badge>}</dd></div><div><dt className="text-slate-500">Joined</dt><dd>{formatDate(c.created_at)}</dd></div></dl>
        {mine ? <p className="text-sm text-slate-500">This is your own account.</p> : <CustomerActions id={c.id} name={c.name} status={c.status} role={c.role} isSuper={me?.role === "super_admin"} />}
      </section>
      <h2 className="mb-3 font-semibold">Orders</h2>
      {c.orders.length === 0 ? <p className="text-sm text-slate-500">No orders yet.</p> : <ul className="card divide-y divide-slate-100">{c.orders.map((o) => <li key={o.id}><Link href={`/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm hover:text-brand"><span>#{o.order_number} · {formatDate(o.created_at)}</span><span className="flex items-center gap-3"><OrderStatusBadge status={o.status} /><b>{formatCents(o.total_cents)}</b></span></Link></li>)}</ul>}
    </>
  );
}
