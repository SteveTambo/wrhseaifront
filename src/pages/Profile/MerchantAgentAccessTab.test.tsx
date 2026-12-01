import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({
  createMerchantAgentKey: vi.fn(),
  fetchMerchantAgentActions: vi.fn(),
  fetchMerchantAgentKeys: vi.fn(),
  fetchMerchantAgentSubscription: vi.fn(),
  deleteMerchantAgentKey: vi.fn(),
  revokeMerchantAgentKey: vi.fn(),
  rotateMerchantAgentKey: vi.fn(),
}));

vi.mock("../../api/merchantAgentApi", () => api);

import MerchantAgentAccessTab from "./MerchantAgentAccessTab";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  api.fetchMerchantAgentActions.mockResolvedValue([]);
});

describe("MerchantAgentAccessTab", () => {
  beforeEach(() => {
    api.fetchMerchantAgentSubscription.mockResolvedValue({
      tier: "FREE",
      proUntil: null,
      pendingIntentId: null,
      monthlyPriceUsdc: 5,
      periodDays: 30,
    });
  });

  it("creates a Free integration and shows the returned key once", async () => {
    api.fetchMerchantAgentKeys.mockResolvedValue([]);
    api.createMerchantAgentKey.mockResolvedValue({
      id: "agent-1",
      name: "Catalog helper",
      key: "wrhse_agent_secret",
    });
    const user = userEvent.setup();
    render(<MerchantAgentAccessTab />);

    await screen.findByText("No AI integrations yet.");
    await user.type(
      screen.getByRole("textbox", { name: /Integration name/ }),
      "Catalog helper",
    );
    await user.type(screen.getByLabelText(/password/i), "correct horse");
    await user.click(screen.getByRole("button", { name: "Create agent key" }));

    await waitFor(() =>
      expect(api.createMerchantAgentKey).toHaveBeenCalledWith({
        name: "Catalog helper",
        scopes: ["catalog:read", "catalog:draft"],
        currentPassword: "correct horse",
      }),
    );
    expect(
      await screen.findByDisplayValue("wrhse_agent_secret"),
    ).toBeInTheDocument();
    expect(screen.getByText(/will not show it again/i)).toBeInTheDocument();
  });

  it("describes free drafts and Pro live product publishing", async () => {
    api.fetchMerchantAgentKeys.mockResolvedValue([]);
    const user = userEvent.setup();
    render(<MerchantAgentAccessTab />);

    await user.click(
      await screen.findByRole("button", { name: /Catalog and listings/ }),
    );
    expect(
      await screen.findByLabelText(/Create and edit drafts/),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText(/Publish drafts/)).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText(/Publish products directly/),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText(/Edit and archive live listings/),
    ).not.toBeInTheDocument();
  });

  it("shows the Free badge and hides Pro permissions on the Free plan", async () => {
    api.fetchMerchantAgentKeys.mockResolvedValue([]);
    const user = userEvent.setup();
    render(<MerchantAgentAccessTab />);

    expect(
      await screen.findByLabelText("Subscription tier: Free"),
    ).toHaveTextContent("Free plan");
    await user.click(
      screen.getByRole("button", { name: /Catalog and listings/ }),
    );
    await user.click(
      screen.getByRole("button", { name: /Orders and checkout/ }),
    );
    await user.click(
      screen.getByRole("button", { name: /Buyer messages and wishlists/ }),
    );
    expect(screen.queryByLabelText(/Edit store profile/)).toBeNull();
    expect(screen.getByLabelText(/Read buyer messages/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Publish drafts/)).toBeNull();
    expect(screen.queryByText(/unlock with Pro/i)).toBeNull();
  });

  it("shows the Pro badge and every permission on the Pro plan", async () => {
    api.fetchMerchantAgentKeys.mockResolvedValue([]);
    const user = userEvent.setup();
    api.fetchMerchantAgentSubscription.mockResolvedValue({
      tier: "PRO",
      proUntil: "2099-01-01T00:00:00Z",
      pendingIntentId: null,
      monthlyPriceUsdc: 5,
      periodDays: 30,
    });
    render(<MerchantAgentAccessTab />);

    expect(
      await screen.findByLabelText("Subscription tier: Pro"),
    ).toHaveTextContent("Pro plan");
    for (const group of [
      "Catalog and listings",
      "Store profile",
      "Orders and checkout",
      "Buyer messages and wishlists",
      "Agent chat",
    ]) {
      await user.click(screen.getByRole("button", { name: new RegExp(group) }));
    }
    expect(
      await screen.findByLabelText(/Edit store profile/),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Publish drafts/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Read buyer messages/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Reply to buyers/)).toBeInTheDocument();
    expect(
      screen.getByLabelText(/Read orders and tickets/),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(/Archive completed orders and used tickets/),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Manage categories/)).toBeInTheDocument();
    expect(screen.queryByText(/unlock with Pro/i)).toBeNull();
  });

  it("shows MCP setup instructions for each supported local agent CLI", async () => {
    api.fetchMerchantAgentKeys.mockResolvedValue([]);
    const user = userEvent.setup();
    render(<MerchantAgentAccessTab />);

    await user.click(
      await screen.findByRole("button", {
        name: /Setup instructions for Codex, Claude Code, and Copilot CLI/,
      }),
    );

    expect(
      screen.getByText(/Create a Pro key with Talk to my agent/),
    ).toBeInTheDocument();
    expect(screen.getByText("Codex CLI")).toBeInTheDocument();
    expect(screen.getByText("Claude Code")).toBeInTheDocument();
    expect(screen.getByText("GitHub Copilot CLI")).toBeInTheDocument();
    expect(screen.getByText("copilot mcp")).toBeInTheDocument();
  });
});
