import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({
  createMerchantAgentKey: vi.fn(),
  fetchMerchantAgentKeys: vi.fn(),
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
  it("creates a read/write integration and shows the returned key once", async () => {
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
        scopes: ["catalog:read", "catalog:write"],
      }),
    );
    expect(
      await screen.findByDisplayValue("wrhse_agent_secret"),
    ).toBeInTheDocument();
    expect(screen.getByText(/will not show it again/i)).toBeInTheDocument();
  });

  it("requires write permission alongside publish permission", async () => {
    api.fetchMerchantAgentKeys.mockResolvedValue([]);
    render(<MerchantAgentAccessTab />);
    await screen.findByLabelText(/Publish drafts/);
    const writePermission = screen.getByLabelText(/Create and edit listings/);
    await userEvent.setup().click(writePermission);
    const publishPermission = screen.getByLabelText(/Publish drafts/);
    expect(publishPermission).toBeDisabled();
  });

  it("explains that read access includes private and public storefront data", async () => {
    api.fetchMerchantAgentKeys.mockResolvedValue([]);
    render(<MerchantAgentAccessTab />);

    expect(await screen.findByLabelText(/Read store data/)).toBeInTheDocument();
    expect(
      screen.getByText(/orders, tickets, and buyer messages/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/browse public storefronts and live listings/i),
    ).toBeInTheDocument();
  });

  it("describes draft, published listing, and archive capabilities", async () => {
    api.fetchMerchantAgentKeys.mockResolvedValue([]);
    render(<MerchantAgentAccessTab />);

    expect(
      await screen.findByLabelText(/Create and edit listings/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /edit published product descriptions.*archive or restore products/i,
      ),
    ).toBeInTheDocument();
  });

  it("offers separate store profile and category permissions", async () => {
    api.fetchMerchantAgentKeys.mockResolvedValue([]);
    render(<MerchantAgentAccessTab />);

    expect(
      await screen.findByLabelText(/Manage categories/),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Edit store profile/)).toBeInTheDocument();
    expect(screen.getByText(/logo or banner image URLs/i)).toBeInTheDocument();
  });
});
