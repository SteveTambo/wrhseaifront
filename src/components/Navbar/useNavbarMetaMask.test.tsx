import type { PropsWithChildren } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAppStore } from "../../redux/store";
import type { CartItem } from "../../redux/cartReducer";

const { discoverEvmWallets, openExternal, readEvmUsdcBalance } = vi.hoisted(
  () => ({
    discoverEvmWallets: vi.fn(),
    openExternal: vi.fn(),
    readEvmUsdcBalance: vi.fn(),
  }),
);
vi.mock("../../lib/evmWallet", () => ({
  discoverEvmWallets,
  readEvmUsdcBalance,
}));
vi.mock("../../lib/native", () => ({ openExternal }));

import useNavbarMetaMask from "./useNavbarMetaMask";
import type { EvmWallet } from "../../lib/evmWallet";

const cartItem: CartItem = {
  id: 1,
  title: "Coffee",
  price: 5,
  isConsignment: false,
  supplierWallet: null,
  quantity: 1,
  tenantSlug: null,
  areaIds: [],
};

function makeWrapper(products: CartItem[]) {
  const store = createAppStore({ preloadedState: { cart: { products } } });
  return function Wrapper({ children }: PropsWithChildren) {
    return <Provider store={store}>{children}</Provider>;
  };
}

function setUserAgent(userAgent: string) {
  Object.defineProperty(navigator, "userAgent", {
    value: userAgent,
    configurable: true,
  });
}

afterEach(() => {
  Reflect.deleteProperty(navigator, "userAgent");
  discoverEvmWallets.mockReset();
  openExternal.mockReset();
  readEvmUsdcBalance.mockReset();
});

describe("useNavbarMetaMask", () => {
  it("does not offer or open MetaMask on mobile", async () => {
    setUserAgent(
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1",
    );
    discoverEvmWallets.mockResolvedValueOnce([]);
    const { result } = renderHook(() => useNavbarMetaMask(), {
      wrapper: makeWrapper([cartItem]),
    });

    await act(async () => {
      await result.current.connectMetaMask();
    });

    expect(openExternal).not.toHaveBeenCalled();
    expect(discoverEvmWallets).not.toHaveBeenCalled();
  });

  it("keeps the MetaMask install fallback on desktop", async () => {
    setUserAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/128.0.0.0 Safari/537.36",
    );
    discoverEvmWallets.mockResolvedValueOnce([]);
    const { result } = renderHook(() => useNavbarMetaMask(), {
      wrapper: makeWrapper([]),
    });

    await act(async () => {
      await result.current.connectMetaMask();
    });

    expect(openExternal).toHaveBeenCalledWith("https://metamask.io/download/");
  });

  it("loads the connected wallet's USDC balance and refreshes on network change", async () => {
    setUserAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/128.0.0.0 Safari/537.36",
    );
    const address = "0x1111111111111111111111111111111111111111";
    const listeners: Record<string, (...args: unknown[]) => void> = {};
    const provider = {
      request: vi.fn(
        async ({ method }: { method: string; params?: unknown[] }) =>
          method === "eth_requestAccounts" ? [address] : null,
      ),
      on: vi.fn((event: string, handler: (...args: unknown[]) => void) => {
        listeners[event] = handler;
      }),
      removeListener: vi.fn(),
    };
    const wallet: EvmWallet = {
      id: "metamask",
      name: "MetaMask",
      brand: "metamask",
      provider,
    };
    discoverEvmWallets.mockResolvedValue([wallet]);
    readEvmUsdcBalance.mockResolvedValueOnce(12.5).mockResolvedValueOnce(13);

    const { result } = renderHook(() => useNavbarMetaMask(), {
      wrapper: makeWrapper([]),
    });

    await act(async () => {
      expect(await result.current.connectMetaMask()).toBe(true);
    });
    await waitFor(() => expect(result.current.evmUsdcBalance).toBe(12.5));
    expect(result.current.evmWalletName).toBe("MetaMask");

    await act(async () => {
      listeners.chainChanged?.();
    });
    await waitFor(() => expect(result.current.evmUsdcBalance).toBe(13));
    expect(readEvmUsdcBalance).toHaveBeenCalledTimes(2);
  });

  it("clears the active EVM wallet when switching to another wallet", async () => {
    setUserAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/128.0.0.0 Safari/537.36",
    );
    const address = "0x1111111111111111111111111111111111111111";
    discoverEvmWallets.mockResolvedValue([
      {
        id: "metamask",
        name: "MetaMask",
        brand: "metamask",
        provider: {
          request: vi.fn(async () => [address]),
        },
      },
    ]);
    const { result } = renderHook(() => useNavbarMetaMask(), {
      wrapper: makeWrapper([]),
    });

    await act(async () => {
      expect(await result.current.connectMetaMask()).toBe(true);
    });
    expect(result.current.evmWalletAddress).toBe(address);

    act(() => result.current.clearEvmWallet());

    expect(result.current.evmWalletAddress).toBeNull();
    expect(result.current.evmWalletName).toBeNull();
    expect(result.current.evmUsdcBalance).toBeNull();
    expect(result.current.evmUsdcBalanceLoading).toBe(false);
  });
});
