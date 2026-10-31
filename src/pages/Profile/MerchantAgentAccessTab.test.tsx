import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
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
    render(<MerchantAgentAccessTab />);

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
    render(<MerchantAgentAccessTab />);

    expect(
      await screen.findByLabelText("Subscription tier: Free"),
    ).toHaveTextContent("Free plan");
    expect(screen.queryByLabelText(/Edit store profile/)).toBeNull();
    expect(screen.getByLabelText(/Read buyer messages/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Publish drafts/)).toBeNull();
    expect(screen.queryByText(/unlock with Pro/i)).toBeNull();
  });

  it("shows the Pro badge and every permission on the Pro plan", async () => {
    api.fetchMerchantAgentKeys.mockResolvedValue([]);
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

  it("uses the styled confirmation dialog to delete a revoked key", async () => {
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
    const nativeConfirm = vi.spyOn(window, "confirm");
    const user = userEvent.setup();
    render(<MerchantAgentAccessTab />);

    const buttons = await screen.findAllByRole("button", { name: "Delete" });
    expect(buttons).toHaveLength(1);
    await user.click(buttons[0]);
    expect(
      screen.getByRole("dialog", { name: "Confirm API key action" }),
    ).toHaveTextContent("Delete the revoked key “Retired”?");
    expect(api.deleteMerchantAgentKey).not.toHaveBeenCalled();
    expect(nativeConfirm).not.toHaveBeenCalled();
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Delete",
      }),
    );
    await waitFor(() =>
      expect(api.deleteMerchantAgentKey).toHaveBeenCalledWith("k-old"),
    );
  });

  it("requires the current password to rotate a key and shows the write audit", async () => {
    api.fetchMerchantAgentSubscription.mockResolvedValue({
      tier: "PRO",
      proUntil: "2099-01-01T00:00:00Z",
      pendingIntentId: null,
      monthlyPriceUsdc: 5,
      periodDays: 30,
    });
    api.fetchMerchantAgentKeys.mockResolvedValue([
      {
        id: "key-1",
        name: "Catalog helper",
        keyPrefix: "wrhse_agent_",
        scopes: ["catalog:write"],
        createdAt: "2026-10-30T00:00:00.000Z",
        lastUsedAt: "2026-10-31T00:00:00.000Z",
        revokedAt: null,
      },
    ]);
    api.fetchMerchantAgentActions.mockResolvedValue([
      {
        id: "action-1",
        agentKeyId: "key-1",
        keyName: "Catalog helper",
        toolName: "update_product",
        targetId: "42",
        allowed: true,
        createdAt: "2026-10-31T12:00:00.000Z",
      },
    ]);
    api.rotateMerchantAgentKey.mockResolvedValue({
      id: "key-2",
      name: "Catalog helper",
      key: "wrhse_agent_rotated",
    });
    const user = userEvent.setup();
    render(<MerchantAgentAccessTab />);

    expect(
      await screen.findByText(/Catalog helper: update_product/),
    ).toBeInTheDocument();
    expect(await screen.findByText(/Target 42/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Rotate" }));
    const dialog = screen.getByRole("dialog", {
      name: "Confirm API key action",
    });
    const confirm = within(dialog).getByRole("button", { name: "Rotate" });
    expect(confirm).toBeDisabled();
    await user.type(
      within(dialog).getByLabelText(/password/i),
      "correct horse",
    );
    await user.click(confirm);

    await waitFor(() =>
      expect(api.rotateMerchantAgentKey).toHaveBeenCalledWith("key-1", {
        name: "Catalog helper",
        scopes: ["catalog:write"],
        currentPassword: "correct horse",
      }),
    );
  });
});
