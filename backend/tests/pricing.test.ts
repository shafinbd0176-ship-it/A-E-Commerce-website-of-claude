import { describe, expect, it } from "vitest";
import { canTransition, computeTotals } from "../src/modules/orders/pricing";

describe("computeTotals", () => {
  it("adds shipping below the free-shipping threshold", () => {
    expect(computeTotals([{ unitPriceCents: 5000, quantity: 2 }])).toEqual({ subtotalCents: 10000, shippingCents: 900, totalCents: 10900 });
  });
  it("ships free above the threshold", () => {
    expect(computeTotals([{ unitPriceCents: 8000, quantity: 2 }]).shippingCents).toBe(0);
  });
  it("charges nothing for an empty cart", () => {
    expect(computeTotals([]).totalCents).toBe(0);
  });
});

describe("canTransition", () => {
  it("allows the normal flow", () => {
    expect(canTransition("pending", "confirmed")).toBe(true);
    expect(canTransition("shipped", "delivered")).toBe(true);
  });
  it("blocks skipping steps and leaving terminal states", () => {
    expect(canTransition("pending", "shipped")).toBe(false);
    expect(canTransition("delivered", "cancelled")).toBe(false);
    expect(canTransition("cancelled", "pending")).toBe(false);
  });
});
