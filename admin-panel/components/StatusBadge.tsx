import type { OrderStatus } from "@/lib/types";
import { cap } from "@/lib/format";
import { Badge } from "./ui";

const TONE = { pending: "warn", confirmed: "info", processing: "info", shipped: "info", delivered: "success", cancelled: "danger" } as const;
export function OrderStatusBadge({ status }: { status: OrderStatus }) { return <Badge tone={TONE[status]}>{cap(status)}</Badge>; }
export function PaymentBadge({ status, sandbox }: { status: string; sandbox?: boolean }) {
  const tone = status === "paid" ? "success" : status === "pending" ? "warn" : status === "refunded" ? "neutral" : "danger";
  return <span className="inline-flex items-center gap-1"><Badge tone={tone}>{cap(status)}</Badge>{sandbox && <Badge tone="sandbox">SANDBOX</Badge>}</span>;
}
