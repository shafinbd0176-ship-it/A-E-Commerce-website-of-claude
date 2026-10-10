import Link from "next/link";
import { requireUser } from "@/lib/server";

const NAV = [["/account", "Overview"], ["/account/orders", "Orders"], ["/account/addresses", "Addresses"], ["/account/support", "Support"]];
export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  await requireUser("/account");
  return (
    <div className="grid gap-8 md:grid-cols-[12rem_1fr]">
      <nav aria-label="Account" className="flex gap-2 overflow-x-auto md:flex-col">
        {NAV.map(([h, l]) => <Link key={h} href={h} className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium hover:bg-white hover:text-brand">{l}</Link>)}
      </nav>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
