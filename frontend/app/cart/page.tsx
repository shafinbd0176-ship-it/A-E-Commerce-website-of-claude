import type { Metadata } from "next";
import { CartView } from "@/components/CartView";
import { ErrorState } from "@/components/ui";
import { apiServer, requireUser } from "@/lib/server";
import type { Cart } from "@/lib/types";

export const metadata: Metadata = { title: "Your cart" };
export default async function CartPage() {
  await requireUser("/cart");
  let cart: Cart;
  try { cart = (await apiServer<{ data: Cart }>("cart")).data; } catch (e) { return <ErrorState message={(e as Error).message} />; }
  return <div><h1 className="mb-6 text-3xl font-bold">Your cart</h1><CartView initial={cart} /></div>;
}
