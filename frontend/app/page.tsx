import Link from "next/link";
import { ArrowRight, Recycle, ShieldCheck, Wrench } from "lucide-react";
import { ErrorState, EmptyState } from "@/components/ui";
import { ProductCard } from "@/components/product";
import { apiServer } from "@/lib/server";
import { CONDITION_HELP, CONDITION_LABEL } from "@/lib/format";
import type { Category, Paged, Product } from "@/lib/types";

export default async function Home() {
  let featured: Product[] = [], recent: Product[] = [], cats: Category[] = [], failed = "";
  try {
    [featured, recent, cats] = await Promise.all([
      apiServer<Paged<Product>>("products?featured=true&pageSize=4").then((r) => r.data),
      apiServer<Paged<Product>>("products?sort=newest&pageSize=8").then((r) => r.data),
      apiServer<{ data: Category[] }>("categories", { revalidate: 300 }).then((r) => r.data),
    ]);
  } catch (e) { failed = (e as Error).message; }

  return (
    <div className="space-y-16">
      <section className="grid items-center gap-8 overflow-hidden rounded-2xl bg-slate px-6 py-12 text-white sm:px-12 md:grid-cols-2">
        <div>
          <p className="text-sm font-medium text-accent">Rebuilt · Refurbished · Upcycled</p>
          <h1 className="mt-3 text-4xl font-bold leading-tight tracking-tight sm:text-5xl">Technology deserves a second life.</h1>
          <p className="mt-4 max-w-md text-slate-300">We repair, rebuild and creatively reuse electronics, so good hardware stays in use instead of in a drawer or a landfill.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/products" className="btn-primary">Shop products <ArrowRight className="h-4 w-4" aria-hidden /></Link>
            <Link href="/products?condition=upcycled" className="btn border border-slate-500 text-white hover:border-white">See upcycled pieces</Link>
          </div>
        </div>
        <ul className="grid gap-3 text-sm">
          {[[Wrench, "Rebuilt with care", "Each product is labelled by how it was made: refurbished, rebuilt or upcycled."], [Recycle, "Reuse first", "Products are made from existing hardware and reclaimed components."], [ShieldCheck, "Clear information", "Condition, stock and price are shown on every product page."]].map(([I, t, d]) => {
            const Icon = I as typeof Wrench;
            return <li key={t as string} className="flex gap-3 rounded-xl bg-white/5 p-4 ring-1 ring-white/10"><Icon className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden /><div><p className="font-semibold">{t as string}</p><p className="text-slate-300">{d as string}</p></div></li>;
          })}
        </ul>
      </section>

      {failed ? <ErrorState message={failed} /> : (
        <>
          {cats.length > 0 && (
            <section aria-labelledby="cats">
              <h2 id="cats" className="mb-4 text-2xl font-bold">Shop by category</h2>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {cats.map((c) => (
                  <li key={c.id}><Link href={`/products?category=${c.slug}`} className="card flex items-center justify-between p-4 transition hover:border-brand hover:shadow-sm"><span className="font-semibold">{c.name}</span><span className="text-sm text-slate-500">{c.product_count}</span></Link></li>
                ))}
              </ul>
            </section>
          )}
          {featured.length > 0 && (
            <section aria-labelledby="feat">
              <h2 id="feat" className="mb-4 text-2xl font-bold">Featured</h2>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{featured.map((p) => <ProductCard key={p.id} p={p} />)}</div>
            </section>
          )}
          <section aria-labelledby="new">
            <div className="mb-4 flex items-end justify-between"><h2 id="new" className="text-2xl font-bold">New arrivals</h2><Link href="/products?sort=newest" className="text-sm font-medium text-brand hover:underline">View all</Link></div>
            {recent.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{recent.map((p) => <ProductCard key={p.id} p={p} />)}</div>
              : <EmptyState title="No products yet" text="New arrivals will appear here as soon as they're listed." />}
          </section>
        </>
      )}

      <section aria-labelledby="cond" className="card p-6 sm:p-8">
        <h2 id="cond" className="text-2xl font-bold">How we label products</h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-3">
          {(Object.keys(CONDITION_LABEL) as (keyof typeof CONDITION_LABEL)[]).map((k) => <div key={k}><dt className="font-semibold">{CONDITION_LABEL[k]}</dt><dd className="mt-1 text-sm text-slate-600">{CONDITION_HELP[k]}</dd></div>)}
        </dl>
      </section>
    </div>
  );
}
