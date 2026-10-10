import { randomBytes } from "crypto";
import { env } from "../../config/env";

export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
export interface CreatePaymentInput { orderRef: string; amountCents: number; token?: string }
export interface PaymentResult { status: PaymentStatus; providerRef: string; message?: string }

/** Every real gateway is added as another implementation of this interface. */
export interface PaymentProvider {
  readonly name: string;
  readonly isSandbox: boolean;
  createPayment(i: CreatePaymentInput): Promise<PaymentResult>;
  verifyPayment(providerRef: string): Promise<PaymentResult>;
  refundPayment(providerRef: string, amountCents: number): Promise<{ ok: boolean }>;
  getPaymentStatus(providerRef: string): Promise<PaymentStatus>;
}

/**
 * LOCAL TESTING ONLY. Moves no money. The status is encoded in the reference
 * (sbx_<status>_<random>), so it needs no storage. Token "tok_fail" simulates a decline.
 */
export class SandboxProvider implements PaymentProvider {
  readonly name = "sandbox";
  readonly isSandbox = true;
  private ref = (s: PaymentStatus) => `sbx_${s}_${randomBytes(6).toString("hex")}`;
  async createPayment(i: CreatePaymentInput): Promise<PaymentResult> {
    if (i.token === "tok_fail") return { status: "failed", providerRef: this.ref("failed"), message: "Your card was declined." };
    return { status: "paid", providerRef: this.ref("paid") };
  }
  async getPaymentStatus(ref: string): Promise<PaymentStatus> {
    const s = ref.split("_")[1] as PaymentStatus;
    return ["pending", "paid", "failed", "refunded"].includes(s) ? s : "failed";
  }
  async verifyPayment(ref: string): Promise<PaymentResult> { return { status: await this.getPaymentStatus(ref), providerRef: ref }; }
  async refundPayment(ref: string): Promise<{ ok: boolean }> { return { ok: ref.startsWith("sbx_paid_") }; }
}

let instance: PaymentProvider | null = null;
export function getPaymentProvider(): PaymentProvider {
  if (!instance) {
    switch (env.PAYMENT_PROVIDER) {
      case "sandbox": instance = new SandboxProvider(); break;
    }
  }
  return instance!;
}
