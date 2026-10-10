import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Filters, LoadError, PageHeader, Td, TableCard, Th } from "@/components/page";
import { ProductRowActions } from "@/components/ProductForm";
import { Badge, EmptyState, Pagination } from "@/components/ui";
import { ProductImage } from "@/components/ProductImage";
import { formatCents, formatDate } from "@/lib/format";
import { one, SP } from "@/lib/params";
import { tryApi } from "@/lib/server";
import type { Category, Paged, Product } from "@/lib/types";

export const metadata: Metadata = { title: "Products" };
export default async function Products({ searchParams }: { searchParams: SP }) {
  const f = { q: one(searchParams.q), status: one(searchParams.status), category: one(searchParams.category), sort: one(searchParams.sort) ?? "newest", page: one(searchParams.page) ?? "1" };
  const qs = new URLSearchParams({ page: f.page, pageSize: "15", sort: f.sort });
  (["q", "status", "category"] as const).forEach((k) => f[k] && qs.set(k, f[k]!));
  const [r, c] = await Promise.all([tryApi<Paged<Product>>(`admin/products?${qs}`), tryApi<{ data: Category[] }>("categories")]);
  const cats = c.ok ? c.data.data : [];
  return (
    <>
      <PageHeader title="Products" actions={<Link href="/products/new" className="btn-primary"><Plus className="h-4 w-4" aria-hidden />Add product</Link>} />
      <Filters action="/products">
        <div><label htmlFor="q" className="label">Search</label><input id="q" name="q" defaultValue={f.q} className="input w-56" placeholder="Name, SKU, description" /></div>
        <div><label htmlFor="status" className="label">Status</label><select id="status" name="status" defaultValue={f.status ?? ""} className="input"><option value="">All</option><option value="active">Active</option><option value="draft">Draft</option><option value="archived">Archived</option></select></div>
        <div><label htmlFor="category" className="label">Category</label><select id="category" name="category" defaultValue={f.category ?? ""} className="input"><option value="">All</option>{cats.map((x) => <option key={x.id} value={x.slug}>{x.name}</option>)}</select></div>
        <div><label htmlFor="sort" className="label">Sort</label><select id="sort" name="sort" defaultValue={f.sort} className="input"><option value="newest">Newest</option><option value="name">Name</option><option value="price_asc">Price ↑</option><option value="price_desc">Price ↓</option></select></div>
      </Filters>
      {!r.ok ? <LoadError r={r} /> : r.data.data.length === 0 ? <EmptyState title="No products found" text={f.q || f.status || f.category ? "Try different filters." : "Add your first product to start building the catalog."} action={{ href: "/products/new", label: "Add product" }} /> : (
        <>
          <TableCard>
            <thead><tr><Th>Product</Th><Th>Category</Th><Th>Price</Th><Th>Stock</Th><Th>Status</Th><Th>Updated</Th><Th right>Actions</Th></tr></thead>
            <tbody>{r.data.data.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <Td><div className="flex items-center gap-3"><div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-slate-100"><ProductImage src={p.image_url} alt="" /></div><div><Link href={`/products/${p.id}`} className="font-medium hover:text-brand">{p.name}</Link><p className="text-xs text-slate-500">{p.sku}{p.featured && " · Featured"}</p></div></div></Td>
                <Td>{p.category ?? "None"}</Td><Td>{formatCents(p.price_cents)}</Td>
                <Td>{p.stock === 0 ? <Badge tone="danger">Out</Badge> : p.stock <= 3 ? <Badge tone="warn">{p.stock}</Badge> : p.stock}</Td>
                <Td><Badge tone={p.status === "active" ? "success" : p.status === "draft" ? "warn" : "neutral"}>{p.status}</Badge></Td>
                <Td className="text-slate-500">{formatDate(p.updated_at)}</Td>
                <Td right><ProductRowActions id={p.id} name={p.name} status={p.status} /></Td>
              </tr>))}</tbody>
          </TableCard>
          <Pagination page={r.data.meta.page} totalPages={r.data.meta.totalPages} basePath="/products" params={{ q: f.q, status: f.status, category: f.category, sort: f.sort }} />
        </>
      )}
    </>
  );
}
