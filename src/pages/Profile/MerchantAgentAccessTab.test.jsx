import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({
  createMerchantAgentKey: vi.fn(),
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
    await user.click(screen.getByRole("button", { name: "Create agent key" }));

    await waitFor(() =>
      expect(api.createMerchantAgentKey).toHaveBeenCalledWith({
        name: "Catalog helper",
        scopes: ["catalog:read", "catalog:draft", "catalog:publish"],
      }),
    );
    expect(
      await screen.findByDisplayValue("wrhse_agent_secret"),
    ).toBeInTheDocument();
    expect(screen.getByText(/will not show it again/i)).toBeInTheDocument();
  });

  it("allows Free draft publishing and locks Pro capabilities", async () => {
    api.fetchMerchantAgentKeys.mockResolvedValue([]);
    render(<MerchantAgentAccessTab />);
    await screen.findByLabelText(/Publish drafts/);
    const publishPermission = screen.getByLabelText(/Publish drafts/);
    expect(publishPermission).toBeEnabled();
    expect(screen.getByLabelText(/Publish products directly/)).toBeDisabled();
    expect(screen.getByLabelText(/Edit store profile/)).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: /Upgrade to Pro/ }),
    ).not.toBeInTheDocument();
  });

  it("keeps buyer data out of the read permission and offers it separately, off by default", async () => {
    api.fetchMerchantAgentKeys.mockResolvedValue([]);
    render(<MerchantAgentAccessTab />);

    const read = await screen.findByLabelText(/Read store data/);
    expect(read).toBeChecked();
    expect(
      screen.getByText(/No buyer information: orders, tickets and messages/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/browse public storefronts and live listings/i),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Read buyer messages/)).toBeDisabled();
    expect(screen.getByLabelText(/Reply to buyers/)).toBeDisabled();
    expect(screen.getByLabelText(/Edit store profile/)).toBeDisabled();
  });

  it("describes free drafts and Pro live product publishing", async () => {
    api.fetchMerchantAgentKeys.mockResolvedValue([]);
    render(<MerchantAgentAccessTab />);

    expect(
      await screen.findByLabelText(/Create and edit drafts/),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Publish products directly/)).toBeDisabled();
    expect(
      screen.getByLabelText(/Edit and archive live listings/),
    ).toBeDisabled();
  });

  it("offers store profile and messaging permissions on Pro", async () => {
    api.fetchMerchantAgentKeys.mockResolvedValue([]);
    render(<MerchantAgentAccessTab />);

    expect(await screen.findByLabelText(/Edit store profile/)).toBeDisabled();
    expect(screen.getByLabelText(/Read buyer messages/)).toBeDisabled();
    expect(screen.getByLabelText(/Reply to buyers/)).toBeDisabled();
    expect(screen.getByText(/logo or banner image URLs/i)).toBeInTheDocument();
  });

  it("deletes a revoked key after confirmation and keeps active keys undeletable", async () => {
    const row = {
      name: "Old",
      keyPrefix: "wrhse_a",
      scopes: ["catalog:read"],
      lastUsedAt: null,
    };
    api.fetchMerchantAgentKeys.mockResolvedValue([
      { ...row, id: "k-live", revokedAt: null },
      {
        ...row,
        id: "k-old",
        name: "Retired",
        revokedAt: "2026-10-01T00:00:00Z",
      },
    ]);
    api.deleteMerchantAgentKey.mockResolvedValue(undefined);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const user = userEvent.setup();
    render(<MerchantAgentAccessTab />);

    const buttons = await screen.findAllByRole("button", { name: "Delete" });
    expect(buttons).toHaveLength(1);
    await user.click(buttons[0]);
    await waitFor(() =>
      expect(api.deleteMerchantAgentKey).toHaveBeenCalledWith("k-old"),
    );
  });
});
