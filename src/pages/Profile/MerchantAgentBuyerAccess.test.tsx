import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({
  createMerchantAgentKey: vi.fn(),
  fetchMerchantAgentActions: vi.fn(),
  fetchMerchantAgentKeys: vi.fn(),
  fetchMerchantAgentSubscription: vi.fn(),
}));

vi.mock("../../api/merchantAgentApi", () => api);

import MerchantAgentAccessTab from "./MerchantAgentAccessTab";

describe("MerchantAgentAccessTab buyer checkout", () => {
  beforeEach(() => {
    api.fetchMerchantAgentActions.mockResolvedValue([]);
    api.fetchMerchantAgentSubscription.mockResolvedValue({
      tier: "FREE",
      proUntil: null,
      pendingIntentId: null,
      monthlyPriceUsdc: 5,
      periodDays: 30,
    });
  });

  it("adds checkout purchasing only when the merchant opts in", async () => {
    api.fetchMerchantAgentKeys.mockResolvedValue([]);
    api.createMerchantAgentKey.mockResolvedValue({
      id: "agent-buyer",
      name: "Buyer agent",
      key: "wrhse_agent_buyer_secret",
    });
    const user = userEvent.setup();
    render(<MerchantAgentAccessTab />);

    await user.type(
      await screen.findByRole("textbox", { name: /Integration name/ }),
      "Buyer agent",
    );
    await user.type(
      screen.getByLabelText("Confirm with your current password"),
      "correct horse",
    );
    const purchasePermission = screen.getByLabelText(/Allow agent purchases/);
    expect(purchasePermission).not.toBeChecked();
    await user.click(purchasePermission);
    await user.click(screen.getByRole("button", { name: "Create agent key" }));

    await waitFor(() =>
      expect(api.createMerchantAgentKey).toHaveBeenCalledWith({
        name: "Buyer agent",
        scopes: ["catalog:read", "catalog:draft", "checkout:purchase"],
        currentPassword: "correct horse",
      }),
    );
  });
});
