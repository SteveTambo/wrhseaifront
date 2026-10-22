import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import useMessagePolling from "./useMessagePolling";

const api = vi.hoisted(() => ({
  fetchMerchantConversation: vi.fn(),
  markMerchantConversationRead: vi.fn(),
}));
vi.mock("../../api/merchantMessageApi", () => api);
vi.mock("../../lib/merchantNotifications", () => ({
  markMerchantConversationSeen: vi.fn(),
}));

describe("useMessagePolling", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
  });
  afterEach(() => vi.useRealTimers());

  it("retries marking a conversation read after the first attempt failed", async () => {
    api.fetchMerchantConversation
      .mockResolvedValueOnce({
        messages: [{ id: "m2", createdAt: "2026-01-01T00:00:00Z" }],
      })
      .mockResolvedValue({ messages: [] });
    api.markMerchantConversationRead
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(undefined);
    const setListRefresh = vi.fn();
    renderHook(() =>
      useMessagePolling({
        selected: { id: "c1", messages: [] } as never,
        userId: "u1",
        selectedIdRef: { current: "c1" },
        setSelected: vi.fn(),
        setListRefresh,
      }),
    );

    await act(() => vi.advanceTimersByTimeAsync(8000));
    expect(api.markMerchantConversationRead).toHaveBeenCalledTimes(1);
    expect(setListRefresh).not.toHaveBeenCalled();

    await act(() => vi.advanceTimersByTimeAsync(8000));
    expect(api.markMerchantConversationRead).toHaveBeenCalledTimes(2);
    expect(setListRefresh).toHaveBeenCalledTimes(1);

    await act(() => vi.advanceTimersByTimeAsync(8000));
    expect(api.markMerchantConversationRead).toHaveBeenCalledTimes(2);
  });
});
