"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Activity, FolderTree, LayoutDashboard, LifeBuoy, LogOut, Menu, Package, ShoppingBag, Star, Users, Wallet, X } from "lucide-react";
import { useEffect, useState } from "react";
import { sessionCall } from "@/lib/client";
import { Logo } from "./Logo";

const NAV = [
  ["/", "Dashboard", LayoutDashboard], ["/products", "Products", Package], ["/categories", "Categories", FolderTree], ["/orders", "Orders", ShoppingBag],
  ["/customers", "Customers", Users], ["/payments", "Payments", Wallet], ["/reviews", "Reviews", Star], ["/support", "Support", LifeBuoy], ["/health", "Health & audit", Activity],
] as const;

export function Shell({ user, children }: { user: { name: string; email: string; role: string }; children: React.ReactNode }) {
  const path = usePathname(); const router = useRouter();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const logout = async () => { await sessionCall("logout"); router.replace("/login"); router.refresh(); };
  const nav = (
    <nav aria-label="Admin" className="flex flex-1 flex-col gap-1 p-3">
      {NAV.map(([href, label, Icon]) => {
        const on = href === "/" ? path === "/" : path.startsWith(href);
        return <Link key={href} href={href} aria-current={on ? "page" : undefined} className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${on ? "bg-white/10 text-white" : "text-slate-300 hover:bg-white/5 hover:text-white"}`}><Icon className="h-4 w-4" aria-hidden />{label}</Link>;
      })}
    </nav>
  );
  const foot = (
    <div className="border-t border-white/10 p-3 text-sm text-slate-300">
      <p className="truncate font-medium text-white">{user.name}</p><p className="truncate text-xs">{user.email} · {user.role === "super_admin" ? "Super admin" : "Admin"}</p>
      <button onClick={logout} className="mt-2 flex items-center gap-2 text-xs hover:text-white"><LogOut className="h-3.5 w-3.5" aria-hidden />Sign out</button>
    </div>
  );
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="sticky top-0 hidden h-screen flex-col bg-slate lg:flex"><div className="p-4"><Logo light /></div>{nav}{foot}</aside>
      <div className="flex items-center justify-between bg-slate px-4 py-3 text-white lg:hidden">
        <Logo light />
        <button onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? "Close menu" : "Open menu"}>{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
      </div>
      {open && <div className="fixed inset-x-0 bottom-0 top-[52px] z-40 flex flex-col bg-slate lg:hidden">{nav}{foot}</div>}
      <main id="main" className="min-w-0 p-4 sm:p-8">{children}</main>
    </div>
  );
}
