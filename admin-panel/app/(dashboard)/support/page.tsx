import type { Metadata } from "next";
import { TicketThread } from "@/components/AdminActions";
import { Filters, LoadError, PageHeader } from "@/components/page";
import { EmptyState, Pagination } from "@/components/ui";
import { one, SP } from "@/lib/params";
import { tryApi } from "@/lib/server";
import type { Paged, Ticket } from "@/lib/types";

export const metadata: Metadata = { title: "Support" };
export default async function Support({ searchParams }: { searchParams: SP }) {
  const f = { status: one(searchParams.status), page: one(searchParams.page) ?? "1" };
  const qs = new URLSearchParams({ page: f.page, pageSize: "10" }); if (f.status) qs.set("status", f.status);
  const r = await tryApi<Paged<Ticket>>(`admin/support/tickets?${qs}`);
  return (
    <>
      <PageHeader title="Support" />
      <Filters action="/support"><div><label htmlFor="status" className="label">Status</label><select id="status" name="status" defaultValue={f.status ?? ""} className="input"><option value="">All</option><option value="open">Open</option><option value="pending">Replied (pending)</option><option value="resolved">Resolved</option></select></div></Filters>
      {!r.ok ? <LoadError r={r} /> : r.data.data.length === 0 ? <EmptyState title="No tickets found" text="Customer questions will appear here." /> : (<>
        <div className="space-y-4">{r.data.data.map((t) => <TicketThread key={t.id} t={t} />)}</div>
        <Pagination page={r.data.meta.page} totalPages={r.data.meta.totalPages} basePath="/support" params={{ status: f.status }} />
      </>)}
    </>
  );
}
