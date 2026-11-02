import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AgentSubscriptionReceipts from "./AgentSubscriptionReceipts";

const fetchReceipts = vi.hoisted(() => vi.fn());

vi.mock("../../api/merchantAgentApi", () => ({
  fetchMerchantAgentProReceipts: fetchReceipts,
}));

describe("AgentSubscriptionReceipts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reloads receipt history when its refresh key changes", async () => {
    fetchReceipts.mockResolvedValueOnce([]).mockResolvedValueOnce([
      {
        intentId: "intent-paid",
        paidAt: "2026-10-27T10:00:00.000Z",
        paymentMethod: "USDC",
        walletAddress: null,
        txSignature: null,
        netAmount: 5,
        vatAmount: 0.8,
        transactionFee: 0.08,
        total: 5.88,
      },
    ]);
    const view = render(<AgentSubscriptionReceipts refreshKey={0} />);
    await screen.findByText("Subscription payment receipts will appear here.");

    view.rerender(<AgentSubscriptionReceipts refreshKey={1} />);

    await waitFor(() => expect(fetchReceipts).toHaveBeenCalledTimes(2));
    expect(await screen.findByText("5.88 USDC")).toBeInTheDocument();
  });
});
