import { describe, expect, it } from "vitest";
import { SandboxProvider } from "../src/modules/payments/provider";

describe("SandboxProvider", () => {
  const p = new SandboxProvider();
  it("is clearly marked as sandbox", () => expect(p.isSandbox).toBe(true));
  it("approves by default and the reference reports paid", async () => {
    const r = await p.createPayment({ orderRef: "1", amountCents: 100 });
    expect(r.status).toBe("paid");
    expect(await p.getPaymentStatus(r.providerRef)).toBe("paid");
    expect((await p.refundPayment(r.providerRef, 100)).ok).toBe(true);
  });
  it("declines the failure token", async () => {
    const r = await p.createPayment({ orderRef: "1", amountCents: 100, token: "tok_fail" });
    expect(r.status).toBe("failed");
    expect((await p.refundPayment(r.providerRef, 100)).ok).toBe(false);
  });
});
