import type { Metadata } from "next";
import Link from "next/link";
import { Package } from "lucide-react";
import { OrderStatusBadge, PaymentBadge } from "@/components/StatusBadge";
import { EmptyState, ErrorState, Pagination } from "@/components/ui";
import { formatCents, formatDate } from "@/lib/format";
import { one, SP } from "@/lib/params";
import { apiServer } from "@/lib/server";
import type { OrderRow, Paged } from "@/lib/types";

export const metadata: Metadata = { title: "Your orders" };
export default async function Orders({ searchParams }: { searchParams: SP }) {
  const page = one(searchParams.page) ?? "1";
  let res: Paged<OrderRow>;
  try { res = await apiServer<Paged<OrderRow>>(`orders?page=${encodeURIComponent(page)}&pageSize=10`); } catch (e) { return <ErrorState message={(e as Error).message} />; }
  return (
    <div>
      <h1 className="mb-6 text-3xl font-bold">Your orders</h1>
      {res.data.length === 0 ? <EmptyState icon={<Package className="h-8 w-8" />} title="No orders yet" text="When you place an order it will show up here." action={{ href: "/products", label: "Browse products" }} /> : (
        <>
          <ul className="space-y-3">{res.data.map((o) => (
            <li key={o.id}><Link href={`/account/orders/${o.id}`} className="card flex flex-wrap items-center justify-between gap-3 p-4 transition hover:border-brand">
              <div><p className="font-semibold">Order #{o.order_number}</p><p className="text-sm text-slate-500">{formatDate(o.created_at)}</p></div>
              <div className="flex flex-wrap items-center gap-2"><OrderStatusBadge status={o.status} />{o.payment_status && <PaymentBadge status={o.payment_status} />}<b className="ml-2">{formatCents(o.total_cents)}</b></div>
            </Link></li>
          ))}</ul>
          <Pagination page={res.meta.page} totalPages={res.meta.totalPages} basePath="/account/orders" params={{}} />
        </>
      )}
    </div>
  );
}
