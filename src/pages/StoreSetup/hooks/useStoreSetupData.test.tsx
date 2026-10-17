import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  fetchSavedSession: vi.fn(),
  fetchCategories: vi.fn(),
  fetchStoreProfile: vi.fn(),
}));

vi.mock("../../../api/storeApi", () => ({
  fetchMySavedTenantApiKey: mocks.fetchSavedSession,
  fetchMyCategories: mocks.fetchCategories,
}));
vi.mock("../../../api/storeProfileApi", () => ({
  fetchMyStoreProfile: mocks.fetchStoreProfile,
}));

import { useOnboardingData, useSavedStoreSession } from "./useStoreSetupData";

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

describe("Store Setup data hooks", () => {
  beforeEach(() => {
    mocks.fetchSavedSession.mockReset();
    mocks.fetchCategories.mockReset();
    mocks.fetchStoreProfile.mockReset();
  });

  afterEach(() => {
    vi.clearAllTimers();
  });

  it("loads the saved store session through its query", async () => {
    const session = { hasKey: true };
    mocks.fetchSavedSession.mockResolvedValue(session);
    const { result } = renderHook(() => useSavedStoreSession(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.data).toEqual(session));
    expect(mocks.fetchSavedSession).toHaveBeenCalledOnce();
    expect(result.current.isError).toBe(false);
  });

  it("loads the onboarding profile and categories together", async () => {
    const store = { id: "store-1" };
    const categories = [{ id: "category-1", name: "Clothing" }];
    mocks.fetchStoreProfile.mockResolvedValue(store);
    mocks.fetchCategories.mockResolvedValue(categories);
    const { result } = renderHook(() => useOnboardingData("store-1"), {
      wrapper: createWrapper(),
    });

    await waitFor(() =>
      expect(result.current.data).toEqual({ store, categories }),
    );
    expect(mocks.fetchStoreProfile).toHaveBeenCalledOnce();
    expect(mocks.fetchCategories).toHaveBeenCalledOnce();
  });

  it("does not fetch onboarding data without a tenant slug", async () => {
    const { result } = renderHook(() => useOnboardingData(undefined), {
      wrapper: createWrapper(),
    });

    await act(async () => Promise.resolve());
    expect(result.current.fetchStatus).toBe("idle");
    expect(mocks.fetchStoreProfile).not.toHaveBeenCalled();
    expect(mocks.fetchCategories).not.toHaveBeenCalled();
  });
});
