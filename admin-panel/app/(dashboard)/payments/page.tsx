import type { Metadata } from "next";
import { LoadError, PageHeader, Td, TableCard, Th } from "@/components/page";
import { PaymentBadge } from "@/components/StatusBadge";
import { EmptyState, Pagination } from "@/components/ui";
import { formatCents, formatDateTime } from "@/lib/format";
import { one, SP } from "@/lib/params";
import { tryApi } from "@/lib/server";
import type { Paged } from "@/lib/types";

export const metadata: Metadata = { title: "Payments" };
interface P { id: string; provider: string; status: string; amount_cents: number; is_sandbox: boolean; created_at: string; order_number: number; customer: string }
export default async function Payments({ searchParams }: { searchParams: SP }) {
  const page = one(searchParams.page) ?? "1";
  const r = await tryApi<Paged<P>>(`admin/payments?page=${encodeURIComponent(page)}&pageSize=20`);
  return (
    <>
      <PageHeader title="Payments" sub="Refunds happen automatically when an order is cancelled; there is no separate refund action." />
      <div role="note" className="mb-4 rounded-lg bg-violet-50 p-3 text-sm text-violet-900 ring-1 ring-violet-200">Rows marked <b>SANDBOX</b> are test payments. No money moved.</div>
      {!r.ok ? <LoadError r={r} /> : r.data.data.length === 0 ? <EmptyState title="No payments yet" /> : (<>
        <TableCard><thead><tr><Th>Order</Th><Th>Customer</Th><Th>Provider</Th><Th>Amount</Th><Th>Status</Th><Th>Date</Th></tr></thead>
          <tbody>{r.data.data.map((p) => <tr key={p.id}><Td>#{p.order_number}</Td><Td>{p.customer}</Td><Td>{p.provider === "cod" ? "Cash on delivery" : p.provider}</Td><Td>{formatCents(p.amount_cents)}</Td><Td><PaymentBadge status={p.status} sandbox={p.is_sandbox} /></Td><Td className="text-slate-500">{formatDateTime(p.created_at)}</Td></tr>)}</tbody></TableCard>
        <Pagination page={r.data.meta.page} totalPages={r.data.meta.totalPages} basePath="/payments" params={{}} />
      </>)}
    </>
  );
}
