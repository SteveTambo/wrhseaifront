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

describe("MerchantAgentAccessTab key actions", () => {
  it("uses the styled confirmation dialog to delete a revoked key", async () => {
    api.fetchMerchantAgentSubscription.mockResolvedValue({
      tier: "FREE",
      proUntil: null,
      pendingIntentId: null,
      monthlyPriceUsdc: 5,
      periodDays: 30,
    });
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

    expect(await screen.findByText("Retired")).toBeInTheDocument();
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
