"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { FormEvent, useState } from "react";
import { sessionCall } from "@/lib/client";
import { ApiError } from "@/lib/errors";
import { Field, useAction } from "./ui";

export function AuthForm({ mode, next, title, adminNote }: { mode: "login" | "register"; next: string; title?: string; adminNote?: string }) {
  const router = useRouter();
  const { busy, run } = useAction();
  const [show, setShow] = useState(false);
  const [err, setErr] = useState<ApiError | null>(null);

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    run(async () => {
      setErr(null);
      try {
        await sessionCall(mode, mode === "login" ? { email: f.get("email"), password: f.get("password") } : { name: f.get("name"), email: f.get("email"), password: f.get("password") });
        router.replace(next); router.refresh();
      } catch (e) { setErr(e as ApiError); }
    });
  };
  const reg = mode === "register";
  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-3xl font-bold">{title ?? (reg ? "Create your account" : "Log in")}</h1>
      {adminNote && <p className="mt-1 text-sm text-slate-600">{adminNote}</p>}
      <form onSubmit={submit} className="card mt-6 space-y-4 p-6" noValidate>
        {err && !err.details.length && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{err.message}</p>}
        {reg && <Field label="Name" error={err?.field("name")}>{(p) => <input {...p} name="name" required maxLength={100} autoComplete="name" className="input" />}</Field>}
        <Field label="Email" error={err?.field("email")}>{(p) => <input {...p} name="email" type="email" required autoComplete="email" className="input" />}</Field>
        <Field label="Password" error={err?.field("password")} hint={reg ? "At least 8 characters." : undefined}>
          {(p) => (
            <div className="relative">
              <input {...p} name="password" type={show ? "text" : "password"} required minLength={reg ? 8 : undefined} autoComplete={reg ? "new-password" : "current-password"} className="input pr-10" />
              <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-500">{show ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}</button>
            </div>
          )}
        </Field>
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Please wait…" : reg ? "Create account" : "Log in"}</button>
      </form>
      {!adminNote && <p className="mt-4 text-center text-sm text-slate-600">{reg ? <>Already have an account? <Link className="font-medium text-brand" href={`/login?next=${encodeURIComponent(next)}`}>Log in</Link></> : <>New to SecondLife? <Link className="font-medium text-brand" href={`/register?next=${encodeURIComponent(next)}`}>Create an account</Link></>}</p>}
    </div>
  );
}
