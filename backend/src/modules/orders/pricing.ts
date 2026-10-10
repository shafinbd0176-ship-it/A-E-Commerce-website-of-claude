export const SHIPPING_CENTS = 900;
export const FREE_SHIPPING_OVER_CENTS = 15000;

export function computeTotals(lines: { unitPriceCents: number; quantity: number }[]) {
  const subtotal = lines.reduce((a, l) => a + l.unitPriceCents * l.quantity, 0);
  const shipping = subtotal === 0 || subtotal > FREE_SHIPPING_OVER_CENTS ? 0 : SHIPPING_CENTS;
  return { subtotalCents: subtotal, shippingCents: shipping, totalCents: subtotal + shipping };
}

const FLOW: Record<string, string[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};
export const canTransition = (from: string, to: string) => (FLOW[from] ?? []).includes(to);
