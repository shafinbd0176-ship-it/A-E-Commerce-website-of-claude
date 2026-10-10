import type { Metadata } from "next";
import Link from "next/link";
import { OrderStatusBadge } from "@/components/StatusBadge";
import { ErrorState } from "@/components/ui";
import { formatCents, formatDate } from "@/lib/format";
import { apiServer, requireUser } from "@/lib/server";
import type { OrderRow, Paged } from "@/lib/types";

export const metadata: Metadata = { title: "Your account" };
export default async function Account() {
  const user = await requireUser("/account");
  let orders: OrderRow[] = [], error = "";
  try { orders = (await apiServer<Paged<OrderRow>>("orders?pageSize=3")).data; } catch (e) { error = (e as Error).message; }
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Hello, {user.name.split(" ")[0]}</h1>
      <section className="card p-5"><h2 className="font-semibold">Profile</h2><dl className="mt-2 text-sm"><div className="flex gap-2"><dt className="text-slate-500">Name</dt><dd>{user.name}</dd></div><div className="flex gap-2"><dt className="text-slate-500">Email</dt><dd>{user.email}</dd></div></dl></section>
      <section className="card p-5">
        <div className="flex items-center justify-between"><h2 className="font-semibold">Recent orders</h2><Link href="/account/orders" className="text-sm font-medium text-brand">View all</Link></div>
        {error ? <ErrorState message={error} /> : orders.length === 0 ? <p className="mt-2 text-sm text-slate-600">No orders yet. <Link className="font-medium text-brand" href="/products">Start shopping</Link></p> : (
          <ul className="mt-3 divide-y divide-slate-100">{orders.map((o) => <li key={o.id}><Link href={`/account/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 hover:text-brand"><span>#{o.order_number} · {formatDate(o.created_at)}</span><span className="flex items-center gap-3"><OrderStatusBadge status={o.status} /><b>{formatCents(o.total_cents)}</b></span></Link></li>)}</ul>
        )}
      </section>
    </div>
  );
}
