import Link from "next/link";
import { Cpu } from "lucide-react";
import { CONDITION_LABEL, formatCents } from "@/lib/format";
import type { Condition, Product } from "@/lib/types";
import { Badge } from "./ui";

export function ConditionBadge({ condition }: { condition: Condition }) {
  return <Badge tone="info">{CONDITION_LABEL[condition]}</Badge>;
}
export function Stock({ stock }: { stock: number }) {
  return stock === 0 ? <Badge tone="danger">Out of stock</Badge> : stock <= 3 ? <Badge tone="warn">Only {stock} left</Badge> : <Badge tone="success">In stock</Badge>;
}
export function ProductImage({ src, alt, className = "" }: { src: string | null; alt: string; className?: string }) {
  return src
    ? <img src={src} alt={alt} loading="lazy" decoding="async" className={`h-full w-full object-cover ${className}`} />
    : <div className={`flex h-full w-full items-center justify-center bg-slate-100 text-slate-400 ${className}`} role="img" aria-label={`${alt} (no image available)`}><Cpu className="h-10 w-10" aria-hidden /></div>;
}
export function ProductCard({ p }: { p: Product }) {
  return (
    <article className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:border-brand hover:shadow-md">
      <Link href={`/products/${p.slug}`} className="block aspect-[4/3] overflow-hidden bg-slate-100">
        <ProductImage src={p.image_url} alt={p.name} className="transition duration-300 group-hover:scale-105" />
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex flex-wrap items-center gap-1.5"><ConditionBadge condition={p.condition} />{p.stock <= 3 && <Stock stock={p.stock} />}</div>
        <h3 className="font-semibold leading-snug"><Link href={`/products/${p.slug}`} className="hover:text-brand">{p.name}</Link></h3>
        {p.category && <p className="text-xs text-slate-500">{p.category}</p>}
        <div className="mt-auto flex items-center justify-between pt-2">
          <span className="text-lg font-bold">{formatCents(p.price_cents)}</span>
          {p.rating_count > 0 && <span className="text-xs text-slate-600" aria-label={`Rated ${p.rating_avg} out of 5`}>★ {p.rating_avg} ({p.rating_count})</span>}
        </div>
      </div>
    </article>
  );
}
