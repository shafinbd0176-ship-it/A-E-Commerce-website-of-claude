import type { Metadata } from "next";
import Link from "next/link";
import { SearchX } from "lucide-react";
import { EmptyState, ErrorState, Pagination } from "@/components/ui";
import { ProductCard } from "@/components/product";
import { CONDITION_LABEL } from "@/lib/format";
import { one, SP } from "@/lib/params";
import { apiServer } from "@/lib/server";
import type { Category, Paged, Product } from "@/lib/types";

export const metadata: Metadata = { title: "Products" };
const SORTS = { newest: "Newest", price_asc: "Price: low to high", price_desc: "Price: high to low", name: "Name" } as const;

export default async function Catalog({ searchParams }: { searchParams: SP }) {
  const f = { q: one(searchParams.q), category: one(searchParams.category), condition: one(searchParams.condition), sort: one(searchParams.sort) ?? "newest", inStock: one(searchParams.inStock), min: one(searchParams.min), max: one(searchParams.max), page: one(searchParams.page) ?? "1" };
  const qs = new URLSearchParams({ sort: f.sort, page: f.page, pageSize: "12" });
  if (f.q) qs.set("q", f.q); if (f.category) qs.set("category", f.category); if (f.condition) qs.set("condition", f.condition); if (f.inStock) qs.set("inStock", "true");
  // The form takes dollars; the API takes cents.
  if (f.min && +f.min >= 0) qs.set("minPrice", String(Math.round(+f.min * 100)));
  if (f.max && +f.max >= 0) qs.set("maxPrice", String(Math.round(+f.max * 100)));

  let res: Paged<Product> | null = null, cats: Category[] = [], error = "";
  try {
    [res, cats] = await Promise.all([apiServer<Paged<Product>>(`products?${qs}`), apiServer<{ data: Category[] }>("categories", { revalidate: 300 }).then((r) => r.data)]);
  } catch (e) { error = (e as Error).message; }
  const active = !!(f.q || f.category || f.condition || f.inStock || f.min || f.max);

  return (
    <div>
      <h1 className="text-3xl font-bold">{f.q ? `Results for “${f.q}”` : "All products"}</h1>
      <form method="get" className="card my-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6" aria-label="Filter products">
        <div className="lg:col-span-2"><label htmlFor="q" className="label">Search</label><input id="q" name="q" defaultValue={f.q} type="search" className="input" placeholder="Name or keyword" /></div>
        <div><label htmlFor="category" className="label">Category</label><select id="category" name="category" defaultValue={f.category ?? ""} className="input"><option value="">All</option>{cats.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}</select></div>
        <div><label htmlFor="condition" className="label">Condition</label><select id="condition" name="condition" defaultValue={f.condition ?? ""} className="input"><option value="">Any</option>{Object.entries(CONDITION_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div><label htmlFor="sort" className="label">Sort by</label><select id="sort" name="sort" defaultValue={f.sort} className="input">{Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div className="grid grid-cols-2 gap-2"><div><label htmlFor="min" className="label">Min $</label><input id="min" name="min" type="number" min="0" step="1" defaultValue={f.min} className="input" /></div><div><label htmlFor="max" className="label">Max $</label><input id="max" name="max" type="number" min="0" step="1" defaultValue={f.max} className="input" /></div></div>
        <label className="flex items-center gap-2 text-sm sm:col-span-2 lg:col-span-3"><input type="checkbox" name="inStock" value="true" defaultChecked={!!f.inStock} className="h-4 w-4" /> In stock only</label>
        <div className="flex gap-2 sm:col-span-2 lg:col-span-3 lg:justify-end"><button className="btn-primary">Apply</button>{active && <Link href="/products" className="btn-secondary">Clear</Link>}</div>
      </form>

      {error ? <ErrorState message={error} /> : res && res.data.length === 0 ? (
        <EmptyState icon={<SearchX className="h-8 w-8" />} title="No products found" text={active ? "Try changing your search or filters." : "Products will appear here once they're listed."} action={active ? { href: "/products", label: "Clear filters" } : undefined} />
      ) : res && (
        <>
          <p className="mb-4 text-sm text-slate-600" aria-live="polite">{res.meta.total} product{res.meta.total === 1 ? "" : "s"}</p>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{res.data.map((p) => <ProductCard key={p.id} p={p} />)}</div>
          <Pagination page={res.meta.page} totalPages={res.meta.totalPages} basePath="/products" params={{ q: f.q, category: f.category, condition: f.condition, sort: f.sort, inStock: f.inStock, min: f.min, max: f.max }} />
        </>
      )}
    </div>
  );
}
