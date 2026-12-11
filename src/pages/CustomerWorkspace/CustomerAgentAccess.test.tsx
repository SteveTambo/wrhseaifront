import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({
  createBuyerAgentKey: vi.fn(),
  fetchBuyerAgentKeys: vi.fn(),
}));

vi.mock("../../api/buyerAgentApi", () => api);

import CustomerAgentAccess from "./CustomerAgentAccess";

describe("CustomerAgentAccess", () => {
  beforeEach(() => {
    api.fetchBuyerAgentKeys.mockResolvedValue([]);
  });

  it("offers buyer scopes and creates buyer keys separately from merchant tools", async () => {
    api.createBuyerAgentKey.mockResolvedValue({
      id: "buyer-key",
      kind: "BUYER",
      name: "Shopping assistant",
      keyPrefix: "wrhse_agent_buyer",
      scopes: ["checkout:purchase"],
      createdAt: new Date().toISOString(),
      lastUsedAt: null,
      revokedAt: null,
      key: "wrhse_agent_buyer_secret",
    });
    const user = userEvent.setup();
    render(<CustomerAgentAccess />);

    expect(await screen.findByLabelText(/Allow agent purchases/)).toBeChecked();
    expect(
      screen.getByLabelText(/Read wishlist and price trends/),
    ).not.toBeChecked();
    expect(screen.getByLabelText(/Track wishlist prices/)).not.toBeChecked();
    expect(screen.queryByLabelText(/Read store data/)).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText(/Read orders and tickets/),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("MCP connection")).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "AI agent instructions" }),
    ).toHaveAttribute("href", "/account/customer/docs");

    await user.type(
      screen.getByRole("textbox", { name: "Integration name" }),
      "Shopping assistant",
    );
    await user.type(
      screen.getByLabelText("Confirm with your current password"),
      "correct horse",
    );
    await user.click(screen.getByRole("button", { name: "Create agent key" }));

    await waitFor(() =>
      expect(api.createBuyerAgentKey).toHaveBeenCalledWith({
        name: "Shopping assistant",
        scopes: ["checkout:purchase"],
        currentPassword: "correct horse",
      }),
    );
  });
});
