import Link from "next/link";
import type { ReactNode } from "react";
import { ErrorState } from "./ui";
import type { Loaded } from "@/lib/server";

export function PageHeader({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-bold">{title}</h1>{sub && <p className="mt-1 text-sm text-slate-600">{sub}</p>}</div>{actions}</div>;
}
export function LoadError({ r }: { r: Extract<Loaded<unknown>, { ok: false }> }) {
  return r.status === 401
    ? <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-center text-sm">Your session has expired. <Link className="font-medium text-brand underline" href="/login">Sign in again</Link></div>
    : <ErrorState message={r.status === 403 ? "You don't have permission to view this." : r.error} />;
}
export function TableCard({ children }: { children: ReactNode }) { return <div className="card overflow-x-auto"><table className="w-full min-w-[40rem] text-left text-sm">{children}</table></div>; }
export const Th = ({ children, right }: { children?: ReactNode; right?: boolean }) => <th scope="col" className={`whitespace-nowrap border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 ${right ? "text-right" : ""}`}>{children}</th>;
export const Td = ({ children, right, className = "" }: { children?: ReactNode; right?: boolean; className?: string }) => <td className={`border-b border-slate-100 px-4 py-3 align-middle ${right ? "text-right" : ""} ${className}`}>{children}</td>;
export function Filters({ children, action }: { children: ReactNode; action: string }) {
  return <form action={action} method="get" className="mb-4 flex flex-wrap items-end gap-3">{children}<button className="btn-secondary">Apply</button><Link href={action} className="btn-secondary border-transparent text-slate-600">Reset</Link></form>;
}
