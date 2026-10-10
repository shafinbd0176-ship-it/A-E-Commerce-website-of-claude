import type { Metadata } from "next";
import { LoadError, PageHeader } from "@/components/page";
import { ProductForm } from "@/components/ProductForm";
import { tryApi } from "@/lib/server";
import type { Category } from "@/lib/types";

export const metadata: Metadata = { title: "Add product" };
export default async function NewProduct() {
  const c = await tryApi<{ data: Category[] }>("categories");
  if (!c.ok) return <LoadError r={c} />;
  return <><PageHeader title="Add product" /><ProductForm categories={c.data.data} /></>;
}
