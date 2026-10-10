"use client";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { api } from "@/lib/client";
import { formatDateTime } from "@/lib/format";
import type { Ticket } from "@/lib/types";
import { Badge, errMessage, useAction, useToast } from "./ui";

export function SupportPanel({ tickets }: { tickets: Ticket[] }) {
  const { busy, run } = useAction();
  const toast = useToast(); const router = useRouter();
  const [error, setError] = useState("");

  const create = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const form = e.currentTarget, f = new FormData(form);
    run(async () => { setError(""); try { await api("support/tickets", { method: "POST", body: { subject: f.get("subject"), body: f.get("body") } }); form.reset(); toast("Your question was sent."); router.refresh(); } catch (e) { setError(errMessage(e)); } });
  };
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      <section aria-label="Your conversations" className="space-y-4">
        {tickets.length === 0 && <p className="card p-5 text-sm text-slate-600">You haven&apos;t contacted support yet. Ask us anything using the form.</p>}
        {tickets.map((t) => <Thread key={t.id} t={t} />)}
      </section>
      <form onSubmit={create} className="card h-fit space-y-3 p-5">
        <h2 className="text-lg font-semibold">Ask a question</h2>
        <div><label htmlFor="subject" className="label">Subject</label><input id="subject" name="subject" required maxLength={150} className="input" /></div>
        <div><label htmlFor="body" className="label">Message</label><textarea id="body" name="body" required rows={5} maxLength={3000} className="input" /></div>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Sending…" : "Send"}</button>
      </form>
    </div>
  );
}

function Thread({ t }: { t: Ticket }) {
  const { busy, run } = useAction(); const toast = useToast(); const router = useRouter();
  const reply = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const form = e.currentTarget, f = new FormData(form);
    run(async () => { try { await api(`support/tickets/${t.id}/messages`, { method: "POST", body: { body: f.get("body") } }); form.reset(); router.refresh(); } catch (e) { toast(errMessage(e), "error"); } });
  };
  return (
    <article className="card p-4">
      <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">{t.subject}</h3><Badge tone={t.status === "resolved" ? "success" : t.status === "pending" ? "info" : "warn"}>{t.status === "pending" ? "Replied" : t.status}</Badge></div>
      <ul className="mt-3 space-y-2">{t.messages.map((m, i) => <li key={i} className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${m.is_staff ? "bg-brand-soft" : "ml-auto bg-slate-100"}`}><p className="whitespace-pre-line">{m.body}</p><p className="mt-1 text-[11px] text-slate-500">{m.is_staff ? "SecondLife team" : "You"} · {formatDateTime(m.created_at)}</p></li>)}</ul>
      <form onSubmit={reply} className="mt-3 flex gap-2"><label htmlFor={`m-${t.id}`} className="sr-only">Reply</label><input id={`m-${t.id}`} name="body" required maxLength={3000} className="input" placeholder="Write a reply" /><button className="btn-secondary" disabled={busy}>Send</button></form>
    </article>
  );
}
