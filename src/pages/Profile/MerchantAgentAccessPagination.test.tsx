import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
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
  api.fetchMerchantAgentActions.mockResolvedValue(
    Array.from({ length: 7 }, (_, index) => ({
      id: `action-${index + 1}`,
      agentKeyId: `key-${index + 1}`,
      keyName: `Agent ${index + 1}`,
      toolName: `write_${index + 1}`,
      targetId: null,
      allowed: true,
      createdAt: new Date().toISOString(),
    })),
  );
  api.fetchMerchantAgentKeys.mockResolvedValue(
    Array.from({ length: 7 }, (_, index) => ({
      id: `key-${index + 1}`,
      name: `Integration ${index + 1}`,
      keyPrefix: `prefix-${index + 1}`,
      scopes: ["catalog:read" as const],
      createdAt: new Date().toISOString(),
      lastUsedAt: null,
      revokedAt: null,
    })),
  );
  api.fetchMerchantAgentSubscription.mockResolvedValue({
    tier: "FREE",
    proUntil: null,
    pendingIntentId: null,
    monthlyPriceUsdc: 5,
    periodDays: 30,
  });
});

describe("AI agent list pagination", () => {
  it("paginates write requests and integrations independently", async () => {
    const user = userEvent.setup();
    render(<MerchantAgentAccessTab />);

    expect(await screen.findByText("Integration 1")).toBeInTheDocument();
    expect(screen.queryByText("Integration 6")).not.toBeInTheDocument();
    expect(await screen.findByText("Agent 1: write_1")).toBeInTheDocument();
    expect(screen.queryByText("Agent 6: write_6")).not.toBeInTheDocument();

    const writeRequestPages = screen.getByRole("navigation", {
      name: "Recent agent write requests",
    });
    const integrationPages = screen.getByRole("navigation", {
      name: "Your integrations",
    });
    await user.click(
      within(writeRequestPages).getByRole("button", { name: "Go to page 2" }),
    );
    await user.click(
      within(integrationPages).getByRole("button", { name: "Go to page 2" }),
    );

    expect(screen.getByText("Agent 6: write_6")).toBeInTheDocument();
    expect(screen.queryByText("Agent 1: write_1")).not.toBeInTheDocument();
    expect(screen.getByText("Integration 6")).toBeInTheDocument();
    expect(screen.queryByText("Integration 1")).not.toBeInTheDocument();
  });
});
