import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("./AgentSubscriptionPanel", () => ({
  default: () => <div>Subscription management</div>,
}));

import ProfilePageContent from "./ProfilePageContent";

describe("ProfilePageContent subscription settings", () => {
  it("places Subscriptions after Advertising and opens the subscription panel", () => {
    const setActiveTab = vi.fn();
    const setSearchParams = vi.fn();
    const props = {
      activeTab: "account",
      setActiveTab,
      setSearchParams,
      profileForm: { username: "merchant" },
      currentUser: { username: "merchant" },
      profileAction: {},
      passwordAction: {},
      passwordForm: {},
      emailChangeRequest: {},
    };
    const { rerender } = render(
      <MemoryRouter>
        <ProfilePageContent {...props} />
      </MemoryRouter>,
    );

    const tabNames = screen.getAllByRole("tab").map((tab) => tab.textContent);
    expect(tabNames.indexOf("Subscriptions")).toBe(
      tabNames.indexOf("Advertising") + 1,
    );
    fireEvent.click(screen.getByRole("tab", { name: /Subscriptions/ }));
    expect(setActiveTab).toHaveBeenCalledWith("subscriptions");
    expect(setSearchParams).toHaveBeenCalledWith(
      { tab: "subscriptions" },
      { replace: true },
    );
    rerender(
      <MemoryRouter>
        <ProfilePageContent {...props} activeTab="subscriptions" />
      </MemoryRouter>,
    );
    expect(screen.getByText("Subscription management")).toBeInTheDocument();
  });
});
