import { redirect } from "next/navigation";
import { Shell } from "@/components/Shell";
import { EmptyState } from "@/components/ui";
import { getUser } from "@/lib/server";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  if (!user) redirect("/login");
  if (user.role !== "admin" && user.role !== "super_admin") {
    return <main className="mx-auto max-w-md p-8"><EmptyState title="Access denied" text="This account doesn't have access to the admin panel." action={{ href: "/login", label: "Sign in with another account" }} /></main>;
  }
  return <Shell user={user}>{children}</Shell>;
}
