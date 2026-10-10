import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddToCart } from "@/components/AddToCart";
import { Gallery } from "@/components/Gallery";
import { ConditionBadge, ProductCard, Stock } from "@/components/product";
import { ErrorState } from "@/components/ui";
import { ApiError } from "@/lib/errors";
import { CONDITION_HELP, formatCents, formatDate } from "@/lib/format";
import { apiServer } from "@/lib/server";
import type { ProductDetail } from "@/lib/types";

async function load(slug: string) {
  try { return (await apiServer<{ data: ProductDetail }>(`products/${encodeURIComponent(slug)}`)).data; }
  catch (e) { if (e instanceof ApiError && e.status === 404) return null; throw e; }
}
export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const p = await load(params.slug).catch(() => null);
  return { title: p?.name ?? "Product" };
}

export default async function ProductPage({ params }: { params: { slug: string } }) {
  let p: ProductDetail | null;
  try { p = await load(params.slug); } catch (e) { return <ErrorState message={(e as Error).message} />; }
  if (!p) notFound();
  const images = p.images.length ? p.images : p.image_url ? [{ url: p.image_url, alt: p.name }] : [];
  const specs = Object.entries(p.specs ?? {});

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-slate-500"><Link href="/products" className="hover:text-brand">Products</Link>{p.category && <> / <Link href={`/products?category=${p.category_slug}`} className="hover:text-brand">{p.category}</Link></>}</nav>
      <div className="grid gap-10 md:grid-cols-2">
        <Gallery images={images} name={p.name} />
        <div>
          <div className="flex flex-wrap items-center gap-2"><ConditionBadge condition={p.condition} /><Stock stock={p.stock} /></div>
          <h1 className="mt-3 text-3xl font-bold">{p.name}</h1>
          {p.rating_count > 0 && <p className="mt-1 text-sm text-slate-600">★ {p.rating_avg} · {p.rating_count} review{p.rating_count === 1 ? "" : "s"}</p>}
          <p className="mt-4 text-3xl font-bold">{formatCents(p.price_cents)}</p>
          <p className="mt-4 whitespace-pre-line text-slate-700">{p.description || "No description yet."}</p>
          <p className="mt-3 text-sm text-slate-500">{CONDITION_HELP[p.condition]} · SKU {p.sku}</p>
          <div className="mt-6"><AddToCart productId={p.id} stock={p.stock} /></div>
        </div>
      </div>

      {(p.source_component || p.rebuild_story || specs.length > 0) && (
        <section className="mt-12 grid gap-8 md:grid-cols-2" aria-label="Product details">
          {(p.source_component || p.rebuild_story) && <div className="card p-6"><h2 className="text-lg font-semibold">How it was made</h2>{p.source_component && <p className="mt-2 text-sm"><span className="font-medium">Made from:</span> {p.source_component}</p>}{p.rebuild_story && <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{p.rebuild_story}</p>}</div>}
          {specs.length > 0 && <div className="card p-6"><h2 className="text-lg font-semibold">Specifications</h2><dl className="mt-2 divide-y divide-slate-100 text-sm">{specs.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2"><dt className="text-slate-500">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}</dl></div>}
        </section>
      )}

      <section className="mt-12" aria-labelledby="rv">
        <h2 id="rv" className="text-2xl font-bold">Reviews</h2>
        {p.reviews.length === 0 ? <p className="mt-2 text-sm text-slate-600">No reviews yet. Customers can review a product after their order is delivered.</p> : (
          <ul className="mt-4 space-y-4">{p.reviews.map((r) => <li key={r.id} className="card p-4"><p className="text-sm"><span aria-label={`${r.rating} out of 5 stars`} className="text-amber-500">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</span> <span className="font-medium">{r.author}</span> <span className="text-slate-500">· {formatDate(r.created_at)}</span></p><p className="mt-1 text-sm text-slate-700">{r.body}</p></li>)}</ul>
        )}
      </section>

      {p.related.length > 0 && <section className="mt-12" aria-labelledby="rel"><h2 id="rel" className="mb-4 text-2xl font-bold">You might also like</h2><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{p.related.map((r) => <ProductCard key={r.id} p={r} />)}</div></section>}
    </div>
  );
}
