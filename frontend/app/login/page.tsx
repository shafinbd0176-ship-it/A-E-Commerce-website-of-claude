import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { one, safeNext, SP } from "@/lib/params";
import { getUser } from "@/lib/server";

export const metadata: Metadata = { title: "Log in" };
export default async function Login({ searchParams }: { searchParams: SP }) {
  const next = safeNext(one(searchParams.next));
  if (await getUser()) redirect(next);
  return <AuthForm mode="login" next={next} />;
}
