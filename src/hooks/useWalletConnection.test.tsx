import React from "react";
import { Connection } from "@solana/web3.js";
import { act, renderHook, waitFor } from "@testing-library/react";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";
import walletReducer from "../redux/walletSlice";
import cartReducer from "../redux/cartReducer";
import { openExternal } from "../lib/native";
import { CART_PARAM, decodeCart } from "../lib/cartHandoff";

// The RPC response is a full RpcResponseAndContext; the tests only fill the
// parsed token amount, so the value is cast once here.
type TokenAccounts = Awaited<
  ReturnType<Connection["getParsedTokenAccountsByOwner"]>
>;
type WalletChoice = Parameters<
  ReturnType<typeof useWalletConnection>["connectWallet"]
>[0];

const mocks = vi.hoisted(() => {
  const storedWalletId = { value: "phantom" as string | null };
  return {
    provider: {
      connect: vi.fn(),
      disconnect: vi.fn(),
      on: vi.fn(),
      removeListener: vi.fn(),
      off: vi.fn(),
    },
    solflareProvider: {
      connect: vi.fn(),
      disconnect: vi.fn(),
      on: vi.fn(),
      removeListener: vi.fn(),
      off: vi.fn(),
    },
    storedWalletId,
    getStoredWalletId: vi.fn(() => storedWalletId.value),
    setStoredWalletId: vi.fn((walletId: string) => {
      storedWalletId.value = walletId;
    }),
    clearStoredWallet: vi.fn(() => {
      storedWalletId.value = null;
    }),
    openInAppUrl: vi.fn(
      (href: string) =>
        `https://phantom.app/ul/browse/${encodeURIComponent(href)}`,
    ),
    localStore: {
      get: vi.fn<(key: string) => string | null>(() => null),
      set: vi.fn(),
      remove: vi.fn(),
    },
  };
});

vi.mock("../config", () => ({
  config: {
    solanaRpc: "https://rpc.example",
    usdcMintAddress: "11111111111111111111111111111111",
    hbxMintAddress: "11111111111111111111111111111111",
  },
}));
vi.mock("../lib/native", () => ({
  openExternal: vi.fn(),
  tapFeedback: vi.fn(),
}));
vi.mock("../walletProviders", () => ({
  WALLET_PROVIDERS: {
    phantom: { getProvider: () => mocks.provider },
    solflare: { getProvider: () => mocks.solflareProvider },
    mwa: { getProvider: () => mocks.provider },
    // Not injected on a phone browser: connecting reopens the page in the app.
    inApp: {
      name: "Phantom",
      getProvider: () => null,
      openInAppUrl: mocks.openInAppUrl,
    },
  },
  clearStoredWallet: mocks.clearStoredWallet,
  clearSavedWalletAddress: () => mocks.localStore.remove("walletAddress"),
  readSavedWalletAddress: () => mocks.localStore.get("walletAddress"),
  saveWalletAddress: (address: string) =>
    mocks.localStore.set("walletAddress", address),
  getStoredWalletId: mocks.getStoredWalletId,
  setStoredWalletId: mocks.setStoredWalletId,
}));

import useWalletConnection from "./useWalletConnection";

const addressA = "11111111111111111111111111111112";
const addressB = "11111111111111111111111111111113";

function makeTokenAccounts(amount: number | number[]) {
  const amounts = Array.isArray(amount) ? amount : [amount];
  return {
    value: amounts.map((value) => ({
      account: {
        data: {
          parsed: { info: { tokenAmount: { uiAmount: value } } },
        },
      },
    })),
  } as unknown as TokenAccounts;
}

function makeFailingConnection() {
  return vi
    .spyOn(Connection.prototype, "getParsedTokenAccountsByOwner")
    .mockRejectedValue(new Error("RPC unavailable"));
}

function makeConnectionWithAccounts(accounts: TokenAccounts) {
  return vi
    .spyOn(Connection.prototype, "getParsedTokenAccountsByOwner")
    .mockImplementation(async () => accounts);
}

function makeWrapper() {
  const store = configureStore({ reducer: { wallet: walletReducer } });
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <Provider store={store}>{children}</Provider>;
  };
}

describe("useWalletConnection balance refresh", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    mocks.storedWalletId.value = "phantom";
    mocks.localStore.get.mockReturnValue(null);
    mocks.provider.connect.mockResolvedValue({
      publicKey: { toString: () => addressA },
    });
    mocks.solflareProvider.connect.mockResolvedValue({
      publicKey: { toString: () => addressB },
    });
  });

  it("loads the newly selected wallet", async () => {
    vi.spyOn(
      Connection.prototype,
      "getParsedTokenAccountsByOwner",
    ).mockImplementation(async (owner) =>
      makeTokenAccounts(owner.toString() === addressA ? 10 : 20),
    );
    const { result } = renderHook(() => useWalletConnection(), {
      wrapper: makeWrapper(),
    });

    await act(async () => {
      await result.current.connectWallet("phantom");
    });
    await waitFor(() => {
      expect(result.current.usdcBalance).toBe(10);
      expect(result.current.hbxBalance).toBe(10);
    });

    mocks.provider.connect.mockResolvedValueOnce({
      publicKey: { toString: () => addressB },
    });
    await act(async () => {
      await result.current.connectWallet("phantom");
    });

    await waitFor(() => {
      expect(result.current.usdcBalance).toBe(20);
      expect(result.current.hbxBalance).toBe(20);
    });
  });

  it("preserves the last USDC balance when a refresh fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let shouldFail = false;
    vi.spyOn(
      Connection.prototype,
      "getParsedTokenAccountsByOwner",
    ).mockImplementation(async () => {
      if (shouldFail) throw new Error("RPC unavailable");
      return makeTokenAccounts(8);
    });
    const { result } = renderHook(() => useWalletConnection(), {
      wrapper: makeWrapper(),
    });

    await act(async () => {
      await result.current.connectWallet("phantom");
    });
    await waitFor(() => expect(result.current.usdcBalance).toBe(8));

    shouldFail = true;
    await act(async () => {
      await result.current.refreshBalances(addressA);
    });

    expect(result.current.usdcBalance).toBe(8);
  });

  it("disconnects the previous provider and ignores its late account event", async () => {
    vi.spyOn(
      Connection.prototype,
      "getParsedTokenAccountsByOwner",
    ).mockImplementation(async (owner) =>
      makeTokenAccounts(owner.toString() === addressA ? 10 : 20),
    );
    const { result } = renderHook(() => useWalletConnection(), {
      wrapper: makeWrapper(),
    });

    await act(async () => {
      await result.current.connectWallet("phantom");
    });
    let oldAccountChanged: ((account: unknown) => void) | undefined;
    await waitFor(() => {
      oldAccountChanged = mocks.provider.on.mock.calls.find(
        ([eventName]) => eventName === "accountChanged",
      )?.[1];
      expect(oldAccountChanged).toEqual(expect.any(Function));
    });

    mocks.solflareProvider.connect.mockImplementation(async () => ({
      publicKey: { toString: () => addressA },
    }));
    await act(async () => {
      await result.current.connectWallet("solflare");
    });
    await waitFor(() => expect(result.current.walletAddress).toBe(addressA));
    expect(mocks.provider.disconnect).toHaveBeenCalledOnce();
    expect(mocks.getStoredWalletId()).toBe("solflare");

    await act(async () => {
      oldAccountChanged?.({ toString: () => addressB });
    });
    expect(result.current.walletAddress).toBe(addressA);

    const newAccountChanged = mocks.solflareProvider.on.mock.calls.find(
      ([eventName]) => eventName === "accountChanged",
    )?.[1];
    expect(newAccountChanged).toEqual(expect.any(Function));
    await act(async () => {
      newAccountChanged?.({ toString: () => addressB });
    });
    await waitFor(() => expect(result.current.walletAddress).toBe(addressB));
  });

  it("sums every token account returned for the wallet", async () => {
    makeConnectionWithAccounts(makeTokenAccounts([10, 4]));
    const { result } = renderHook(() => useWalletConnection(), {
      wrapper: makeWrapper(),
    });

    await act(async () => {
      await result.current.connectWallet("phantom");
    });

    await waitFor(() => {
      expect(result.current.usdcBalance).toBe(14);
      expect(result.current.hbxBalance).toBe(14);
    });
  });

  it("exposes an unavailable state when the HBX fetch fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    makeFailingConnection();
    const { result } = renderHook(() => useWalletConnection(), {
      wrapper: makeWrapper(),
    });

    await act(async () => {
      await result.current.connectWallet("phantom");
    });

    await waitFor(() => {
      expect(result.current.hbxBalance).toBeNull();
      expect(result.current.hbxBalanceLoading).toBe(false);
      expect(result.current.hbxBalanceError).toBe(
        "Could not load the HBX balance.",
      );
    });
  });

  it("ignores a late balance response from the previous wallet", async () => {
    const resolvers = new Map();
    vi.spyOn(
      Connection.prototype,
      "getParsedTokenAccountsByOwner",
    ).mockImplementation(
      (owner) =>
        new Promise((resolve) => {
          resolvers.set(owner.toString(), resolve);
        }),
    );
    const { result } = renderHook(() => useWalletConnection(), {
      wrapper: makeWrapper(),
    });

    await act(async () => {
      await result.current.connectWallet("phantom");
    });
    await waitFor(() => expect(resolvers.has(addressA)).toBe(true));

    mocks.provider.connect.mockResolvedValueOnce({
      publicKey: { toString: () => addressB },
    });
    await act(async () => {
      await result.current.connectWallet("phantom");
    });
    await waitFor(() => expect(resolvers.has(addressB)).toBe(true));

    await act(async () => {
      resolvers.get(addressA)(makeTokenAccounts(99));
    });
    expect(result.current.hbxBalance).toBeNull();

    await act(async () => {
      resolvers.get(addressB)(makeTokenAccounts(20));
    });
    await waitFor(() => expect(result.current.hbxBalance).toBe(20));
  });

  it("refreshes when the provider changes accounts directly", async () => {
    vi.spyOn(
      Connection.prototype,
      "getParsedTokenAccountsByOwner",
    ).mockImplementation(async (owner) =>
      makeTokenAccounts(owner.toString() === addressA ? 10 : 20),
    );
    const { result } = renderHook(() => useWalletConnection(), {
      wrapper: makeWrapper(),
    });

    await act(async () => {
      await result.current.connectWallet("phantom");
    });
    await waitFor(() => expect(result.current.hbxBalance).toBe(10));
    let accountChanged: ((account: unknown) => void) | undefined;
    await waitFor(() => {
      accountChanged = mocks.provider.on.mock.calls.find(
        ([eventName]) => eventName === "accountChanged",
      )?.[1];
      expect(accountChanged).toEqual(expect.any(Function));
    });

    await act(async () => {
      accountChanged?.({ toString: () => addressB });
    });

    await waitFor(() => expect(result.current.hbxBalance).toBe(20));
  });

  it("shows the balance in every instance when another instance connects", async () => {
    // A real base58 address, long enough for the shared-address refresh.
    const sharedAddress = "11111111111111111111111111111112";
    mocks.provider.connect.mockImplementation((options) =>
      options?.onlyIfTrusted
        ? Promise.reject(new Error("not trusted yet"))
        : Promise.resolve({ publicKey: { toString: () => sharedAddress } }),
    );
    vi.spyOn(
      Connection.prototype,
      "getParsedTokenAccountsByOwner",
    ).mockImplementation(async () => makeTokenAccounts(7));

    // The navbar and the profile wallet panel each run their own instance.
    const { result } = renderHook(
      () => ({ navbar: useWalletConnection(), panel: useWalletConnection() }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await result.current.panel.connectWallet("phantom");
    });

    await waitFor(() => expect(result.current.panel.usdcBalance).toBe(7));
    await waitFor(() => expect(result.current.navbar.usdcBalance).toBe(7));
    await waitFor(() => expect(result.current.navbar.hbxBalance).toBe(7));
    expect(result.current.navbar.hbxBalanceLoading).toBe(false);
  });

  it("carries the cart into the wallet's browser when the wallet isn't injected", async () => {
    const store = configureStore({
      reducer: { wallet: walletReducer, cart: cartReducer },
      preloadedState: {
        cart: {
          products: [
            {
              id: "p1",
              title: "Iced coffee",
              price: 3.5,
              quantity: 2,
              isConsignment: false,
              supplierWallet: null,
              tenantSlug: null,
              areaIds: [],
            },
          ],
        },
      },
    });
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <Provider store={store}>{children}</Provider>
    );
    const { result } = renderHook(() => useWalletConnection(), { wrapper });

    let connected;
    await act(async () => {
      connected = await result.current.connectWallet(
        "inApp" as unknown as WalletChoice,
      );
    });

    expect(connected).toBe(false);
    const page = new URL(mocks.openInAppUrl.mock.calls[0][0]);
    expect(decodeCart(page.searchParams.get(CART_PARAM))).toEqual([
      expect.objectContaining({ id: "p1", title: "Iced coffee", quantity: 2 }),
    ]);
    expect(openExternal).toHaveBeenCalledWith(
      mocks.openInAppUrl.mock.results[0].value,
    );
  });
});

describe("useWalletConnection across instances", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    mocks.storedWalletId.value = "phantom";
    mocks.localStore.get.mockReturnValue(null);
  });

  it("keeps a pending connect when another instance mounts and restores silently", async () => {
    vi.spyOn(
      Connection.prototype,
      "getParsedTokenAccountsByOwner",
    ).mockImplementation(async () => makeTokenAccounts(1));
    let finishConnect: (value: unknown) => void = () => {};
    mocks.provider.connect.mockImplementation((options) =>
      options?.onlyIfTrusted
        ? Promise.reject(new Error("not trusted"))
        : new Promise((resolve) => {
            finishConnect = resolve;
          }),
    );
    const wrapper = makeWrapper();
    const first = renderHook(() => useWalletConnection(), { wrapper });
    let connecting: Promise<boolean> = Promise.resolve(false);
    act(() => {
      connecting = first.result.current.connectWallet("phantom");
    });
    // A second instance (say, the profile panel) mounts and attempts its silent restore.
    renderHook(() => useWalletConnection(), { wrapper });
    await act(async () => {
      finishConnect({ publicKey: { toString: () => addressB } });
      expect(await connecting).toBe(true);
    });
    await waitFor(() =>
      expect(first.result.current.walletAddress).toBe(addressB),
    );
  });
});

describe("useWalletConnection MWA persistence", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    mocks.storedWalletId.value = "phantom";
    mocks.localStore.get.mockReturnValue(null);
    mocks.provider.connect.mockResolvedValue({
      publicKey: { toString: () => addressA },
    });
  });

  it("stores the first MWA wallet id before persisting its address", async () => {
    const { result } = renderHook(() => useWalletConnection(), {
      wrapper: makeWrapper(),
    });

    await act(async () => {
      await result.current.connectWallet("mwa");
    });

    expect(mocks.setStoredWalletId).toHaveBeenCalledWith("mwa");
    expect(mocks.setStoredWalletId.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.localStore.set.mock.invocationCallOrder[0],
    );
  });
});
