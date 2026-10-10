import Link from "next/link";
import { Logo } from "./Header";

export function Footer() {
  return (
    <footer className="mt-20 bg-slate text-slate-300">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-3">
        <div><div className="text-white"><Logo /></div><p className="mt-3 text-sm">Rebuilt, refurbished and upcycled electronics, given a second useful life.</p></div>
        <nav aria-label="Shop" className="text-sm"><h2 className="mb-3 font-semibold text-white">Shop</h2><ul className="space-y-2"><li><Link className="hover:text-accent" href="/products">All products</Link></li><li><Link className="hover:text-accent" href="/products?sort=newest">New arrivals</Link></li></ul></nav>
        <nav aria-label="Help" className="text-sm"><h2 className="mb-3 font-semibold text-white">Your account</h2><ul className="space-y-2"><li><Link className="hover:text-accent" href="/account/orders">Orders</Link></li><li><Link className="hover:text-accent" href="/account/support">Contact support</Link></li></ul></nav>
      </div>
      <div className="border-t border-slate-700 py-4 text-center text-xs text-slate-400">© {new Date().getFullYear()} SecondLife</div>
    </footer>
  );
}
