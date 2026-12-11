import React from "react";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { compile } from "sass";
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
  api.fetchMerchantAgentActions.mockResolvedValue([]);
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

  it("keeps buyer checkout and wishlist permissions out of the merchant workspace", async () => {
    api.fetchMerchantAgentKeys.mockResolvedValue([]);
    const user = userEvent.setup();
    render(<MerchantAgentAccessTab />);

    await user.click(
      await screen.findByRole("button", { name: /Catalog and listings/ }),
    );
    await user.click(screen.getByRole("button", { name: /^Orders/ }));
    await user.click(
      screen.getByRole("button", { name: /Customer conversations/ }),
    );
    const read = await screen.findByLabelText(/Read store data/);
    expect(read).toBeChecked();
    expect(
      screen.getByText(/Order and ticket details are a separate permission/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/browse public storefronts and live listings/i),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Read customer messages/)).toBeInTheDocument();
    expect(
      screen.getByLabelText(/Read orders and tickets/),
    ).toBeInTheDocument();
    expect(
      screen.queryByLabelText(/Allow agent purchases/),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText(/Read wishlist and price trends/),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText(/Archive completed orders and used tickets/),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText(/Reply to customers/),
    ).not.toBeInTheDocument();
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
    const user = userEvent.setup();
    render(<MerchantAgentAccessTab />);
    await user.click(
      await screen.findByRole("button", { name: /Catalog and listings/ }),
    );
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

    await user.click(await screen.findByRole("button", { name: /^Orders/ }));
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

  it("cancels the Stack's row spacing once the actions are stacked", () => {
    const css = compile(
      resolve("src/pages/Profile/MerchantAgentAccess.scss"),
    ).css;
    expect(css).toMatch(
      /\.merchantAgentPage \.merchantAgentPlanActions > :not\(style\)\s*\{[^}]*margin:\s*0/,
    );
  });
});
