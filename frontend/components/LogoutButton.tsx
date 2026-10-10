"use client";
import { useRouter } from "next/navigation";
import { sessionCall } from "@/lib/client";
import { useAction } from "./ui";

export function LogoutButton() {
  const router = useRouter();
  const { busy, run } = useAction();
  return (
    <button disabled={busy} className="block w-full rounded px-3 py-2 text-left hover:bg-slate-100"
      onClick={() => run(async () => { await sessionCall("logout"); router.push("/"); router.refresh(); })}>
      {busy ? "Logging out…" : "Log out"}
    </button>
  );
}
