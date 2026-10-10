import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { Logo } from "@/components/Logo";
import { getUser } from "@/lib/server";

export const metadata: Metadata = { title: "Sign in" };
export default async function Login() {
  const u = await getUser();
  if (u && (u.role === "admin" || u.role === "super_admin")) redirect("/");
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate px-4">
      <div className="mb-8 text-xl"><Logo light /></div>
      <div className="w-full max-w-md rounded-2xl bg-page p-6"><AuthForm mode="login" next="/" title="Admin sign in" adminNote="Staff accounts only. Customers should use the storefront." /></div>
    </main>
  );
}
