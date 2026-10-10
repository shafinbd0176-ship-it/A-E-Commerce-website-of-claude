import type { Metadata } from "next";
import { Addresses } from "@/components/Addresses";
import { ErrorState } from "@/components/ui";
import { apiServer } from "@/lib/server";
import type { Address } from "@/lib/types";

export const metadata: Metadata = { title: "Addresses" };
export default async function AddressesPage() {
  let list: Address[];
  try { list = (await apiServer<{ data: Address[] }>("addresses")).data; } catch (e) { return <ErrorState message={(e as Error).message} />; }
  return <div><h1 className="mb-6 text-3xl font-bold">Addresses</h1><Addresses initial={list} /></div>;
}
