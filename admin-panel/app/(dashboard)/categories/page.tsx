import type { Metadata } from "next";
import { Categories } from "@/components/Categories";
import { LoadError, PageHeader } from "@/components/page";
import { tryApi } from "@/lib/server";
import type { Category } from "@/lib/types";

export const metadata: Metadata = { title: "Categories" };
export default async function CategoriesPage() {
  const r = await tryApi<{ data: Category[] }>("categories");
  return <><PageHeader title="Categories" sub="Product counts include active products only." />{r.ok ? <Categories list={r.data.data} /> : <LoadError r={r} />}</>;
}
