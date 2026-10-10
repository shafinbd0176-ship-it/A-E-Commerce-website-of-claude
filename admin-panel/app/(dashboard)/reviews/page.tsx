import type { Metadata } from "next";
import { RemoveReview } from "@/components/AdminActions";
import { LoadError, PageHeader, Td, TableCard, Th } from "@/components/page";
import { Badge, EmptyState, Pagination } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { one, SP } from "@/lib/params";
import { tryApi } from "@/lib/server";
import type { Paged } from "@/lib/types";

export const metadata: Metadata = { title: "Reviews" };
interface R { id: string; rating: number; body: string; status: string; created_at: string; product: string; author: string }
export default async function Reviews({ searchParams }: { searchParams: SP }) {
  const page = one(searchParams.page) ?? "1";
  const r = await tryApi<Paged<R>>(`admin/reviews?page=${encodeURIComponent(page)}&pageSize=20`);
  return (
    <>
      <PageHeader title="Reviews" sub="Reviews are published immediately; remove inappropriate ones here." />
      {!r.ok ? <LoadError r={r} /> : r.data.data.length === 0 ? <EmptyState title="No reviews yet" text="Customers can review products after delivery." /> : (<>
        <TableCard><thead><tr><Th>Product</Th><Th>Rating</Th><Th>Review</Th><Th>Author</Th><Th>Status</Th><Th right>Action</Th></tr></thead>
          <tbody>{r.data.data.map((x) => <tr key={x.id}><Td>{x.product}</Td><Td><span className="text-amber-500" aria-label={`${x.rating} out of 5`}>{"★".repeat(x.rating)}{"☆".repeat(5 - x.rating)}</span></Td><Td className="max-w-xs"><p className="line-clamp-3">{x.body}</p><p className="text-xs text-slate-400">{formatDate(x.created_at)}</p></Td><Td>{x.author}</Td><Td>{x.status === "visible" ? <Badge tone="success">Visible</Badge> : <Badge tone="neutral">Removed</Badge>}</Td><Td right>{x.status === "visible" && <RemoveReview id={x.id} />}</Td></tr>)}</tbody></TableCard>
        <Pagination page={r.data.meta.page} totalPages={r.data.meta.totalPages} basePath="/reviews" params={{}} />
      </>)}
    </>
  );
}
