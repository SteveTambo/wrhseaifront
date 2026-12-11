import type { PropsWithChildren } from "react";
import { act, renderHook } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAppStore } from "../../redux/store";
import type { CartItem } from "../../redux/cartReducer";

const { discoverEvmWallets, openExternal } = vi.hoisted(() => ({
  discoverEvmWallets: vi.fn(),
  openExternal: vi.fn(),
}));
vi.mock("../../lib/evmWallet", () => ({ discoverEvmWallets }));
vi.mock("../../lib/native", () => ({ openExternal }));

import useNavbarMetaMask from "./useNavbarMetaMask";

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
  openExternal.mockClear();
});

describe("useNavbarMetaMask", () => {
  it("opens MetaMask on mobile with the cart preserved in the deep link", async () => {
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

    expect(openExternal).toHaveBeenCalledTimes(1);
    const deepLink = openExternal.mock.calls[0]?.[0];
    expect(deepLink).toMatch(/^https:\/\/metamask\.app\.link\/dapp\//);
    expect(deepLink).toContain("/dapp/http://localhost");
    expect(new URL(deepLink!).searchParams.get("cart")).toBeTruthy();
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
});
