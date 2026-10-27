import { describe, expect, it } from "vitest";
import { agentProReceiptOrder } from "./agentProReceipt";

describe("agentProReceiptOrder", () => {
  it("puts the paid subscription, its VAT, the fee and the total on the receipt", () => {
    const order = agentProReceiptOrder({
      intentId: "intent-9",
      paidAt: "2026-10-27T10:00:00.000Z",
      proUntil: "2026-11-26T10:00:00.000Z",
      paymentMethod: "USDC",
      walletAddress: "Wallet111",
      txSignature: "sig-1",
      netAmount: 5,
      vatAmount: 0.8,
      transactionFee: 0.08,
      total: 5.88,
    });
    expect(order.orderId).toBe("intent-9");
    expect(order.date.toISOString()).toBe("2026-10-27T10:00:00.000Z");
    expect(order.txSignature).toBe("sig-1");
    expect(order.items).toEqual([
      { quantity: 1, title: "WRHSE AI agents Pro, 30 days", unitPriceUsdc: 5 },
    ]);
    expect(order.totals).toEqual({
      subtotal: 5,
      vat: 0.8,
      fee: 0.08,
      total: 5.88,
    });
  });
});
