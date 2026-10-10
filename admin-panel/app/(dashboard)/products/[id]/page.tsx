import type { Metadata } from "next";
import Link from "next/link";
import { LoadError, PageHeader } from "@/components/page";
import { ProductForm, ProductRecord, StockAdjust } from "@/components/ProductForm";
import { EmptyState } from "@/components/ui";
import { tryApi } from "@/lib/server";
import type { Category } from "@/lib/types";

export const metadata: Metadata = { title: "Edit product" };
export default async function EditProduct({ params }: { params: { id: string } }) {
  const [p, c] = await Promise.all([tryApi<{ data: ProductRecord }>(`admin/products/${encodeURIComponent(params.id)}`), tryApi<{ data: Category[] }>("categories")]);
  if (!p.ok) return p.status === 404 || p.status === 400 ? <EmptyState title="Product not found" action={{ href: "/products", label: "Back to products" }} /> : <LoadError r={p} />;
  if (!c.ok) return <LoadError r={c} />;
  return (
    <>
      <PageHeader title={p.data.data.name} sub={`SKU ${p.data.data.sku} · currently ${p.data.data.status}`} actions={<Link href="/products" className="btn-secondary">Back</Link>} />
      <div className="mb-6 max-w-3xl"><StockAdjust id={p.data.data.id} /></div>
      <ProductForm product={p.data.data} categories={c.data.data} />
    </>
  );
}
