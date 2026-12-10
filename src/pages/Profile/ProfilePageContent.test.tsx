import React, { type ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("./AgentSubscriptionPanel", () => ({
  default: () => <div>Subscription management</div>,
}));
vi.mock("./ConsumerDeliverySettingsTab", () => ({
  default: () => <div>Delivery settings</div>,
}));

import ProfilePageContent from "./ProfilePageContent";

describe("ProfilePageContent subscription settings", () => {
  it("places Subscriptions after Advertising and opens the subscription panel", () => {
    const setActiveTab = vi.fn();
    const setSearchParams = vi.fn();
    const action = {
      loading: false,
      error: null,
      success: null,
      reset: vi.fn(),
    };
    const props: ComponentProps<typeof ProfilePageContent> = {
      activeTab: "account",
      setActiveTab,
      setSearchParams,
      profileForm: { username: "merchant", email: "merchant@example.test" },
      currentUser: { username: "merchant" },
      profileAction: action,
      passwordAction: action,
      passwordForm: {
        currentPassword: "",
        password: "",
        passwordConfirmation: "",
      },
      emailChangeRequest: { prefill: { name: "", email: "", message: "" } },
      handleProfileSubmit: vi.fn(),
      handleProfileChange: vi.fn(),
      handlePasswordSubmit: vi.fn(),
      handlePasswordChange: vi.fn(),
      setDeleteOpen: vi.fn(),
      teamProps: {
        teamError: null,
        teamSuccess: null,
        handleAddTeamMember: vi.fn(),
        teamProductId: "ALL",
        setTeamProductId: vi.fn(),
        setTeamPage: vi.fn(),
        teamProducts: [],
        teamMemberUsername: "",
        setTeamMemberUsername: vi.fn(),
        teamLoading: false,
        teamOtpSending: false,
        teamMembers: [],
        removingId: null,
        handleRemoveTeamMember: vi.fn(),
        teamTotalCount: 0,
        teamPage: 1,
        teamFetching: false,
      },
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

    rerender(
      <MemoryRouter>
        <ProfilePageContent {...props} activeTab="account" isConsumer />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("tab", { name: /Subscriptions/ }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: /Advertising/ })).toBeNull();
    expect(screen.getByRole("tab", { name: /Delivery/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: /Subscriptions/ }));
    expect(setActiveTab).toHaveBeenLastCalledWith("subscriptions");
    rerender(
      <MemoryRouter>
        <ProfilePageContent {...props} activeTab="subscriptions" isConsumer />
      </MemoryRouter>,
    );
    expect(screen.getByText("Subscription management")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Delivery/ }));
    expect(setActiveTab).toHaveBeenLastCalledWith("delivery");
    expect(setSearchParams).toHaveBeenLastCalledWith(
      { tab: "delivery" },
      { replace: true },
    );
    rerender(
      <MemoryRouter>
        <ProfilePageContent {...props} activeTab="delivery" isConsumer />
      </MemoryRouter>,
    );
    expect(screen.getByText("Delivery settings")).toBeInTheDocument();
    rerender(
      <MemoryRouter>
        <ProfilePageContent {...props} activeTab="account" />
      </MemoryRouter>,
    );
    expect(screen.queryByRole("tab", { name: /Delivery/ })).toBeNull();
  });
});
