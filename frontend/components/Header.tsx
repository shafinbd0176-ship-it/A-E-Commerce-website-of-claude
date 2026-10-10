import Link from "next/link";
import { Menu, Search, ShoppingCart, User as UserIcon } from "lucide-react";
import { apiServer, getUser } from "@/lib/server";
import type { Cart, Category } from "@/lib/types";
import { LogoutButton } from "./LogoutButton";

export function Logo() {
  return (
    <span className="flex items-center gap-2 font-bold tracking-tight">
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate text-accent" aria-hidden>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a7 7 0 1 0 1 8" /><path d="M12 12h8m-3-3 3 3-3 3" /></svg>
      </span>
      SecondLife
    </span>
  );
}

export async function Header() {
  const user = await getUser();
  const [cats, cart] = await Promise.all([
    apiServer<{ data: Category[] }>("categories", { revalidate: 300 }).then((r) => r.data).catch(() => [] as Category[]),
    user ? apiServer<{ data: Cart }>("cart").then((r) => r.data.items.reduce((a, i) => a + i.quantity, 0)).catch(() => 0) : Promise.resolve(0),
  ]);
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
        <Link href="/" aria-label="SecondLife home"><Logo /></Link>
        <form action="/products" role="search" className="mx-auto hidden max-w-md flex-1 sm:block">
          <label htmlFor="hq" className="sr-only">Search products</label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input id="hq" name="q" type="search" placeholder="Search products" className="input pl-9" />
          </div>
        </form>
        <nav aria-label="Account" className="ml-auto flex items-center gap-1 sm:ml-0">
          <Link href="/cart" className="btn-secondary btn-sm relative" aria-label={`Cart, ${cart} items`}>
            <ShoppingCart className="h-4 w-4" aria-hidden /> <span className="hidden sm:inline">Cart</span>
            {cart > 0 && <span className="rounded-full bg-brand px-1.5 text-[11px] font-semibold text-white">{cart}</span>}
          </Link>
          {user ? (
            <details className="relative">
              <summary className="btn-secondary btn-sm cursor-pointer list-none"><UserIcon className="h-4 w-4" aria-hidden /> <span className="hidden max-w-[8rem] truncate sm:inline">{user.name.split(" ")[0]}</span></summary>
              <div className="absolute right-0 mt-2 w-48 rounded-lg border border-slate-200 bg-white p-1 text-sm shadow-lg">
                <Link className="block rounded px-3 py-2 hover:bg-slate-100" href="/account">Account</Link>
                <Link className="block rounded px-3 py-2 hover:bg-slate-100" href="/account/orders">Orders</Link>
                <Link className="block rounded px-3 py-2 hover:bg-slate-100" href="/account/support">Support</Link>
                <LogoutButton />
              </div>
            </details>
          ) : (
            <Link href="/login" className="btn-primary btn-sm">Log in</Link>
          )}
        </nav>
      </div>
      <div className="border-t border-slate-100">
        <nav aria-label="Categories" className="mx-auto flex max-w-6xl items-center gap-5 overflow-x-auto px-4 py-2 text-sm text-slate-600">
          <details className="sm:hidden"><summary className="flex cursor-pointer list-none items-center gap-1"><Menu className="h-4 w-4" aria-hidden />Search</summary>
            <form action="/products" role="search" className="absolute left-0 right-0 z-10 border-b bg-white p-3"><label htmlFor="mq" className="sr-only">Search products</label><input id="mq" name="q" type="search" placeholder="Search products" className="input" /></form>
          </details>
          <Link href="/products" className="whitespace-nowrap font-medium text-ink hover:text-brand">All products</Link>
          {cats.map((c) => <Link key={c.id} href={`/products?category=${c.slug}`} className="whitespace-nowrap hover:text-brand">{c.name}</Link>)}
        </nav>
      </div>
    </header>
  );
}
