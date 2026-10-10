import type { Metadata } from "next";
import { LoadError, PageHeader, Td, TableCard, Th } from "@/components/page";
import { Badge, Pagination } from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import { one, SP } from "@/lib/params";
import { tryApi } from "@/lib/server";

export const metadata: Metadata = { title: "Health & audit" };
type Check = { status: string; latencyMs?: number; error?: string; note?: string; [k: string]: unknown };
interface Health { api: Check; database: Check; cache: Check; payments: { provider: string; mode: string }; backgroundJobs: Check; errorTracking: Check; pythonServices: Check }
interface Log { id: number; action: string; entity: string; entity_id: string | null; meta: Record<string, unknown>; created_at: string; actor: string | null }
const tone = (s: string) => (s === "up" ? "success" : s === "down" ? "danger" : "neutral") as "success" | "danger" | "neutral";
const label = (s: string) => ({ up: "Up", down: "Down", not_configured: "Not configured", not_implemented: "Not implemented" } as Record<string, string>)[s] ?? s;

export default async function HealthPage({ searchParams }: { searchParams: SP }) {
  const page = Number(one(searchParams.page) ?? "1") || 1;
  const [h, a] = await Promise.all([tryApi<{ data: Health }>("admin/health"), tryApi<{ data: Log[] }>(`admin/audit-logs?page=${page}&pageSize=25`)]);
  const rows: [string, Check][] = h.ok ? [["API", h.data.data.api], ["Database", h.data.data.database], ["Cache (Redis)", h.data.data.cache], ["Background jobs", h.data.data.backgroundJobs], ["Error tracking", h.data.data.errorTracking], ["Python services", h.data.data.pythonServices]] : [];
  return (
    <>
      <PageHeader title="Health & audit" sub="Real checks from the API. Features that don't exist yet are labelled as such, not shown as healthy." />
      {!h.ok ? <LoadError r={h} /> : (
        <dl className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map(([k, c]) => <div key={k} className="card p-4"><dt className="flex items-center justify-between text-sm font-medium">{k}<Badge tone={tone(c.status)}>{label(c.status)}</Badge></dt><dd className="mt-2 text-xs text-slate-500">{c.latencyMs !== undefined && `${c.latencyMs} ms. `}{c.error}{c.note}{k === "Database" && c.migrationsApplied !== undefined && `${c.migrationsApplied} migration(s) applied.`}{k === "API" && c.uptimeSec !== undefined && `Up ${Math.round(Number(c.uptimeSec) / 60)} min.`}</dd></div>)}
          <div className="card p-4"><dt className="flex items-center justify-between text-sm font-medium">Payments<Badge tone="sandbox">{h.data.data.payments.provider.toUpperCase()}</Badge></dt><dd className="mt-2 text-xs text-slate-500">{h.data.data.payments.mode}</dd></div>
        </dl>
      )}
      <h2 className="mb-3 font-semibold">Audit log</h2>
      {!a.ok ? <LoadError r={a} /> : a.data.data.length === 0 ? <p className="text-sm text-slate-500">No audit entries yet.</p> : (<>
        <TableCard><thead><tr><Th>When</Th><Th>Actor</Th><Th>Action</Th><Th>Target</Th><Th>Details</Th></tr></thead>
          <tbody>{a.data.data.map((l) => <tr key={l.id}><Td className="whitespace-nowrap text-slate-500">{formatDateTime(l.created_at)}</Td><Td>{l.actor ?? "System"}</Td><Td><code className="text-xs">{l.action}</code></Td><Td className="text-xs">{l.entity}{l.entity_id && <span className="text-slate-400"> {l.entity_id.slice(0, 8)}</span>}</Td><Td className="max-w-xs truncate text-xs text-slate-500" ><span title={JSON.stringify(l.meta)}>{JSON.stringify(l.meta)}</span></Td></tr>)}</tbody></TableCard>
        <Pagination page={page} totalPages={a.data.data.length === 25 ? page + 1 : page} basePath="/health" params={{}} />
      </>)}
    </>
  );
}
