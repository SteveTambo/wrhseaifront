import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

const api = vi.hoisted(() => ({
  createMerchantAgentKey: vi.fn(),
  fetchMerchantAgentActions: vi.fn(),
  fetchMerchantAgentKeys: vi.fn(),
  fetchMerchantAgentSubscription: vi.fn(),
}));

vi.mock("../../api/merchantAgentApi", () => api);

import MerchantAgentAccessTab from "./MerchantAgentAccessTab";

describe("MerchantAgentAccessTab buyer capability boundary", () => {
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

  it("does not offer buyer purchase or wishlist scopes to merchant keys", async () => {
    api.fetchMerchantAgentKeys.mockResolvedValue([]);
    render(<MerchantAgentAccessTab />);

    await screen.findByRole("textbox", { name: /Integration name/ });
    expect(screen.queryByLabelText(/Allow agent purchases/)).toBeNull();
    expect(
      screen.queryByLabelText(/Read wishlist and price trends/),
    ).toBeNull();
    expect(screen.queryByLabelText(/Track wishlist prices/)).toBeNull();
    expect(api.createMerchantAgentKey).not.toHaveBeenCalled();
  });
});
