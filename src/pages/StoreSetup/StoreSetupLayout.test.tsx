import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { queryClient } from "../../lib/queryClient";

import StoreSetupLayout from "./StoreSetupLayout";
import {
  StoreSessionProvider,
  useOptionalStoreSession,
  useStoreSession,
} from "./StoreSessionContext";

const {
  fetchMySavedTenantApiKey,
  fetchMyCategories,
  fetchMyStoreProfile,
  setMyStoreProfile,
} = vi.hoisted(() => ({
  fetchMySavedTenantApiKey: vi.fn(),
  fetchMyCategories: vi.fn(),
  fetchMyStoreProfile: vi.fn(),
  setMyStoreProfile: vi.fn(),
}));

const accountScope = vi.hoisted(() => ({
  current: null as string | null,
}));

vi.mock("../../lib/accountQueryScope", () => ({
  useAccountScope: () => accountScope.current,
}));

vi.mock("../../api/storeApi", () => ({
  fetchMySavedTenantApiKey,
  fetchMyCategories,
}));

vi.mock("../../api/storeProfileApi", () => ({
  fetchMyStoreProfile,
  setMyStoreProfile,
}));

vi.mock("../../components/MerchantSidebar/MerchantSidebar", () => ({
  default: () => <div>Merchant sidebar</div>,
}));

vi.mock("./StoreProfileForm", () => ({
  default: ({
    onSaved,
  }: {
    onSaved: (profile: { status: string; isPublic: boolean }) => void;
  }) => (
    <button
      type="button"
      onClick={() => onSaved({ status: "APPROVED", isPublic: false })}
    >
      save-profile
    </button>
  ),
}));

vi.mock("./CategoriesManager", () => ({
  default: () => <div>Category editor</div>,
}));

vi.mock("./StoreReviewStatus", () => ({
  __esModule: true,
  default: ({ store }: { store?: { status?: string } | null }) => (
    <div>Review: {store?.status ?? "none"}</div>
  ),
  STORE_SAVED_EVENT: "store-saved-event",
}));

describe("StoreSessionContext", () => {
  it("exposes the tenant slug from the provider and leaves optionals empty without one", () => {
    function SessionReader() {
      const session = useStoreSession();
      const maybe = useOptionalStoreSession();
      return (
        <div>
          {session.tenantSlug} / {maybe?.tenantSlug ?? "missing"}
        </div>
      );
    }

    render(
      <StoreSessionProvider value={{ tenantSlug: "shop-a" }}>
        <SessionReader />
      </StoreSessionProvider>,
    );

    expect(screen.getByText("shop-a / shop-a")).toBeInTheDocument();
  });

  it("throws when useStoreSession is accessed outside a provider", () => {
    function BrokenReader() {
      useStoreSession();
      return null;
    }

    expect(() => render(<BrokenReader />)).toThrowError(
      "useStoreSession must be called within StoreSetupLayout",
    );
  });
});

describe("StoreSetupLayout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    queryClient.clear();
    localStorage.clear();
    accountScope.current = null;
  });

  it("clears the previous store when the signed-in account has no saved key", async () => {
    accountScope.current = "account-a";
    fetchMySavedTenantApiKey
      .mockResolvedValueOnce({ hasKey: true, tenantSlug: "shop-a" })
      .mockResolvedValueOnce({ hasKey: false, tenantSlug: null });
    fetchMyStoreProfile.mockResolvedValue({
      id: 4,
      name: "Shop A",
      status: "APPROVED",
      isPublic: false,
    });
    fetchMyCategories.mockResolvedValue([]);

    const page = () => (
      <MemoryRouter initialEntries={["/account/store"]}>
        <StoreSetupLayout />
      </MemoryRouter>
    );
    const { rerender } = render(page());
    expect(
      await screen.findByText("Tenant: shop-a", {}, { timeout: 5000 }),
    ).toBeInTheDocument();

    accountScope.current = "account-b";
    rerender(page());
    expect(
      await screen.findByText(/Save your tenant API key once on the/i),
    ).toBeInTheDocument();
    expect(screen.queryByText("Tenant: shop-a")).not.toBeInTheDocument();
  });

  it("asks the merchant to save a tenant key when none has been stored", async () => {
    fetchMySavedTenantApiKey.mockResolvedValue({
      hasKey: false,
      tenantSlug: null,
    });

    render(
      <MemoryRouter initialEntries={["/account/store"]}>
        <StoreSetupLayout />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Save your tenant API key once on the/i),
      ).toBeInTheDocument();
    });

    expect(
      screen.getByRole("link", { name: /^Payments setup$/i }),
    ).toHaveAttribute("href", "/account/payments");
    expect(screen.getByRole("link", { name: /^Add Key$/i })).toHaveAttribute(
      "href",
      "/account/payments",
    );
  });

  it("shows a retry prompt when the saved-key check fails and retries it", async () => {
    const user = userEvent.setup();
    fetchMySavedTenantApiKey.mockRejectedValue(new Error("network"));

    render(
      <MemoryRouter initialEntries={["/account/store"]}>
        <StoreSetupLayout />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(
          /Couldn't check whether you already have a payments key saved/i,
        ),
      ).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /Try again/i }));
    expect(fetchMySavedTenantApiKey).toHaveBeenCalledTimes(2);
  });

  it("surfaces an onboarding check failure and lets the merchant retry", async () => {
    const user = userEvent.setup();
    fetchMySavedTenantApiKey.mockResolvedValue({
      hasKey: true,
      tenantSlug: "shop-a",
    });
    fetchMyStoreProfile.mockRejectedValue(new Error("boom"));
    fetchMyCategories.mockResolvedValue([]);

    render(
      <MemoryRouter initialEntries={["/account/store"]}>
        <StoreSetupLayout />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Could not check your store setup\./i),
      ).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /Try again/i }));
    expect(fetchMyStoreProfile).toHaveBeenCalledTimes(2);
  });

  it("opens the workspace as soon as the store is created", async () => {
    const user = userEvent.setup();
    fetchMySavedTenantApiKey.mockResolvedValue({
      hasKey: true,
      tenantSlug: "shop-a",
    });
    fetchMyStoreProfile.mockResolvedValue(null);

    render(
      <MemoryRouter initialEntries={["/account/store"]}>
        <StoreSetupLayout />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Set up your store")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "save-profile" }));
    await waitFor(() => {
      expect(screen.getByText("Merchant sidebar")).toBeInTheDocument();
    });
    expect(screen.queryByText("Organize your catalog")).not.toBeInTheDocument();
    expect(fetchMyCategories).not.toHaveBeenCalled();
  });
});
