import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AppDispatch } from "../../redux/store";

vi.mock("../../api/authApi", () => ({ logout: vi.fn() }));

import { logout as logoutRequest } from "../../api/authApi";
import useNavbarActions from "./useNavbarActions";

function makeOptions(getSessionGeneration: () => number) {
  return {
    dispatch: vi.fn() as unknown as AppDispatch,
    walletAddress: null,
    disconnectWallet: vi.fn(),
    setWalletModalOpen: vi.fn(),
    setMenuOpen: vi.fn(),
    setAccountMenuOpen: vi.fn(),
    setAreasMenuOpen: vi.fn(),
    setInfoMenuOpen: vi.fn(),
    setSearchOpen: vi.fn(),
    loggingOut: false,
    setLoggingOut: vi.fn(),
    logoutPending: false,
    setLogoutPending: vi.fn(),
    logoutTimerRef: { current: null },
    getSessionGeneration,
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("useNavbarActions logout", () => {
  it("does not log out a session created during the exit animation", async () => {
    vi.useFakeTimers();
    vi.mocked(logoutRequest).mockResolvedValue({} as never);
    let sessionGeneration = 1;
    const options = makeOptions(() => sessionGeneration);
    const { result } = renderHook(() => useNavbarActions(options));

    await act(async () => {
      await result.current.handleLogout();
    });
    sessionGeneration = 2;
    act(() => {
      vi.advanceTimersByTime(200);
    });

    expect(options.dispatch).not.toHaveBeenCalled();
    expect(options.setLoggingOut).toHaveBeenLastCalledWith(false);
  });
});
