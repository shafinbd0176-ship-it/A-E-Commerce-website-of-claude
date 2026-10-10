import type { Metadata } from "next";
import { CheckoutForm } from "@/components/CheckoutForm";
import { EmptyState, ErrorState } from "@/components/ui";
import { apiServer, requireUser } from "@/lib/server";
import type { Address, Cart } from "@/lib/types";

export const metadata: Metadata = { title: "Checkout" };
export default async function Checkout() {
  const user = await requireUser("/checkout");
  let cart: Cart, addresses: Address[];
  try {
    [cart, addresses] = await Promise.all([apiServer<{ data: Cart }>("cart").then((r) => r.data), apiServer<{ data: Address[] }>("addresses").then((r) => r.data)]);
  } catch (e) { return <ErrorState message={(e as Error).message} />; }
  if (!cart.items.length) return <EmptyState title="Your cart is empty" text="Add something to your cart before checking out." action={{ href: "/products", label: "Browse products" }} />;
  return <div><h1 className="mb-6 text-3xl font-bold">Checkout</h1><CheckoutForm cart={cart} addresses={addresses} userName={user.name} /></div>;
}
