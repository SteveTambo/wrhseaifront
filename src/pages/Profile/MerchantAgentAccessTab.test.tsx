import React from "react";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { compile } from "sass";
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

describe("Free merchant agent permissions", () => {
  beforeEach(() => {
    api.fetchMerchantAgentSubscription.mockResolvedValue({
      tier: "FREE",
      proUntil: null,
      pendingIntentId: null,
      monthlyPriceUsdc: 5,
      periodDays: 30,
    });
  });

  it("keeps buyer data out of catalog reads and offers order reads on Free", async () => {
    api.fetchMerchantAgentKeys.mockResolvedValue([]);
    render(<MerchantAgentAccessTab />);

    const read = await screen.findByLabelText(/Read store data/);
    expect(read).toBeChecked();
    expect(
      screen.getByText(/Order and ticket details are a separate permission/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/browse public storefronts and live listings/i),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Read buyer messages/)).toBeInTheDocument();
    expect(
      screen.getByLabelText(/Read orders and tickets/),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Allow agent purchases/)).not.toBeChecked();
    expect(
      screen.queryByLabelText(/Archive completed orders and used tickets/),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Reply to buyers/)).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText(/Edit store profile/),
    ).not.toBeInTheDocument();
  });
});

describe("Free agent order permissions", () => {
  it("shows only Free permissions and keeps draft publishing unavailable", async () => {
    api.fetchMerchantAgentSubscription.mockResolvedValue({
      tier: "FREE",
      proUntil: null,
      pendingIntentId: null,
      monthlyPriceUsdc: 5,
      periodDays: 30,
    });
    api.fetchMerchantAgentKeys.mockResolvedValue([]);
    render(<MerchantAgentAccessTab />);
    await screen.findByLabelText(/Create and edit drafts/);
    expect(screen.queryByLabelText(/Publish drafts/)).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText(/Publish products directly/),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText(/Edit store profile/),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Subscribe to Pro" }),
    ).toHaveAttribute("href", "/account/profile?tab=subscriptions");
  });

  it("lets Free keys opt in to order and ticket reads without archive access", async () => {
    api.fetchMerchantAgentSubscription.mockResolvedValue({
      tier: "FREE",
      proUntil: null,
      pendingIntentId: null,
      monthlyPriceUsdc: 5,
      periodDays: 30,
    });
    api.fetchMerchantAgentKeys.mockResolvedValue([]);
    const user = userEvent.setup();
    render(<MerchantAgentAccessTab />);

    const orderRead = await screen.findByLabelText(/Read orders and tickets/);
    expect(orderRead).toBeEnabled();
    expect(orderRead).not.toBeChecked();
    await user.click(orderRead);
    expect(orderRead).toBeChecked();
    expect(
      screen.queryByLabelText(/Archive completed orders and used tickets/),
    ).not.toBeInTheDocument();
  });
});

describe("AI agent subscription CTA", () => {
  beforeEach(() => {
    api.fetchMerchantAgentKeys.mockResolvedValue([]);
    api.fetchMerchantAgentSubscription.mockResolvedValue({
      tier: "FREE",
      proUntil: null,
      pendingIntentId: null,
      monthlyPriceUsdc: 5,
      periodDays: 30,
    });
  });

  it("links Free merchants to the Pro subscription page", async () => {
    render(<MerchantAgentAccessTab />);
    const subscribeLink = await screen.findByRole("link", {
      name: "Subscribe to Pro",
    });
    expect(subscribeLink).toHaveAttribute(
      "href",
      "/account/profile?tab=subscriptions",
    );

    const planActions = subscribeLink.parentElement;
    expect(planActions).toHaveClass("merchantAgentPlanActions");
    expect(
      within(planActions!).getByLabelText("Subscription tier: Free"),
    ).toBeInTheDocument();
    expect(planActions!.firstElementChild).toHaveClass("agentTierBadge");
  });

  it("hides the subscribe link for Pro merchants", async () => {
    api.fetchMerchantAgentSubscription.mockResolvedValue({
      tier: "PRO",
      proUntil: "2099-01-01T00:00:00Z",
      pendingIntentId: null,
      monthlyPriceUsdc: 5,
      periodDays: 30,
    });
    render(<MerchantAgentAccessTab />);
    await screen.findByLabelText("Subscription tier: Pro");
    expect(
      screen.queryByRole("link", { name: "Subscribe to Pro" }),
    ).not.toBeInTheDocument();
  });

  it("keeps the CTA orange and makes it full-width and tappable on mobile", () => {
    const css = compile(
      resolve("src/pages/Profile/MerchantAgentAccess.scss"),
    ).css;
    const buttonRules =
      css.match(/\.merchantAgentPage \.merchantAgentPageButton\s*\{[^}]+\}/g) ??
      [];
    const actionsRules =
      css.match(
        /\.merchantAgentPage \.merchantAgentPlanActions\s*\{[^}]+\}/g,
      ) ?? [];
    const artRules =
      css.match(/\.merchantAgentPage \.merchantDocsHeaderArt\s*\{[^}]+\}/g) ??
      [];
    const buttonRule = buttonRules.find((rule) => rule.includes("background:"));
    const actionsRule = actionsRules.find((rule) =>
      rule.includes("display: flex"),
    );
    const mobileButtonRule = buttonRules.find((rule) =>
      rule.includes("min-height: 48px"),
    );
    const mobileActionsRule = actionsRules.find((rule) =>
      rule.includes("flex-direction: column"),
    );
    const mobileArtRule = artRules.find((rule) =>
      rule.includes("display: none"),
    );

    expect(buttonRule).toMatch(/background:\s*var\(--color-brand-orange\)/);
    expect(buttonRule).toMatch(/color:\s*var\(--color-paper\)/);
    expect(actionsRule).toMatch(/display:\s*flex/);
    expect(actionsRule).toMatch(/flex-wrap:\s*wrap/);
    expect(mobileActionsRule).toMatch(/align-items:\s*stretch/);
    expect(mobileActionsRule).toMatch(/width:\s*100%/);
    expect(mobileButtonRule).toMatch(/min-height:\s*48px/);
    expect(mobileButtonRule).toMatch(/width:\s*100%/);
    expect(mobileArtRule).toMatch(/display:\s*none/);
  });

  // Equal-specificity rules are decided by order, so a phone rule that comes
  // before the base rule loses to it (the button stayed 36px and shrink-wrapped
  // on iPhone). The phone rules must come last.
  it("puts the phone rules after the base rules so they actually win", () => {
    const css = compile(
      resolve("src/pages/Profile/MerchantAgentAccess.scss"),
    ).css;
    const last = (needle: RegExp) => {
      let at = -1;
      for (const match of css.matchAll(needle)) at = match.index ?? at;
      return at;
    };
    const baseActions = last(
      /\.merchantAgentPage \.merchantAgentPlanActions\s*\{[^}]*width:\s*fit-content/g,
    );
    const phoneActions = last(
      /\.merchantAgentPage \.merchantAgentPlanActions\s*\{[^}]*flex-direction:\s*column/g,
    );
    const baseButton = last(
      /\.merchantAgentPage \.merchantAgentPageButton\s*\{[^}]*min-height:\s*36px/g,
    );
    const phoneButton = last(
      /\.merchantAgentPage \.merchantAgentPageButton\s*\{[^}]*min-height:\s*48px/g,
    );

    expect(baseActions).toBeGreaterThan(-1);
    expect(baseButton).toBeGreaterThan(-1);
    expect(phoneActions).toBeGreaterThan(baseActions);
    expect(phoneButton).toBeGreaterThan(baseButton);
  });

  // MUI's Stack spacing indents every item after the first by a left margin,
  // which survives turning the row into a column and pushes the button right.
  it("cancels the Stack's row spacing once the actions are stacked", () => {
    const css = compile(
      resolve("src/pages/Profile/MerchantAgentAccess.scss"),
    ).css;
    expect(css).toMatch(
      /\.merchantAgentPage \.merchantAgentPlanActions > :not\(style\)\s*\{[^}]*margin:\s*0/,
    );
  });
});
