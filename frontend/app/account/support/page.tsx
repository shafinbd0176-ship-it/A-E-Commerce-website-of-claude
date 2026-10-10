import type { Metadata } from "next";
import { SupportPanel } from "@/components/Support";
import { ErrorState } from "@/components/ui";
import { apiServer } from "@/lib/server";
import type { Ticket } from "@/lib/types";

export const metadata: Metadata = { title: "Support" };
export default async function SupportPage() {
  let t: Ticket[];
  try { t = (await apiServer<{ data: Ticket[] }>("support/tickets")).data; } catch (e) { return <ErrorState message={(e as Error).message} />; }
  return <div><h1 className="mb-6 text-3xl font-bold">Support</h1><SupportPanel tickets={t} /></div>;
}
