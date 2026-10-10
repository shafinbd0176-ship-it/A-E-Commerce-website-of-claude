import type { Metadata } from "next";
import Link from "next/link";
import { Filters, LoadError, PageHeader, Td, TableCard, Th } from "@/components/page";
import { Badge, EmptyState, Pagination } from "@/components/ui";
import { formatCents, formatDate } from "@/lib/format";
import { one, SP } from "@/lib/params";
import { tryApi } from "@/lib/server";
import type { Paged } from "@/lib/types";

export const metadata: Metadata = { title: "Customers" };
interface Row { id: string; name: string; email: string; status: string; created_at: string; order_count: number; spent_cents: string }
export default async function Customers({ searchParams }: { searchParams: SP }) {
  const f = { q: one(searchParams.q), status: one(searchParams.status), page: one(searchParams.page) ?? "1" };
  const qs = new URLSearchParams({ page: f.page, pageSize: "15" }); if (f.q) qs.set("q", f.q); if (f.status) qs.set("status", f.status);
  const r = await tryApi<Paged<Row>>(`admin/customers?${qs}`);
  return (
    <>
      <PageHeader title="Customers" />
      <Filters action="/customers">
        <div><label htmlFor="q" className="label">Search</label><input id="q" name="q" defaultValue={f.q} className="input w-56" placeholder="Name or email" /></div>
        <div><label htmlFor="status" className="label">Account</label><select id="status" name="status" defaultValue={f.status ?? ""} className="input"><option value="">All</option><option value="active">Active</option><option value="disabled">Disabled</option></select></div>
      </Filters>
      {!r.ok ? <LoadError r={r} /> : r.data.data.length === 0 ? <EmptyState title="No customers found" text="Customers appear here after they register." /> : (<>
        <TableCard><thead><tr><Th>Customer</Th><Th>Joined</Th><Th>Orders</Th><Th>Spent</Th><Th>Account</Th></tr></thead>
          <tbody>{r.data.data.map((c) => <tr key={c.id} className="hover:bg-slate-50"><Td><Link href={`/customers/${c.id}`} className="font-medium text-brand hover:underline">{c.name}</Link><p className="text-xs text-slate-500">{c.email}</p></Td><Td className="text-slate-500">{formatDate(c.created_at)}</Td><Td>{c.order_count}</Td><Td>{formatCents(Number(c.spent_cents))}</Td><Td>{c.status === "active" ? <Badge tone="success">Active</Badge> : <Badge tone="danger">Disabled</Badge>}</Td></tr>)}</tbody></TableCard>
        <Pagination page={r.data.meta.page} totalPages={r.data.meta.totalPages} basePath="/customers" params={{ q: f.q, status: f.status }} />
      </>)}
    </>
  );
}
