import React from "react";
import { Connection } from "@solana/web3.js";
import { act, renderHook, waitFor } from "@testing-library/react";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";
import walletReducer from "../redux/walletSlice";

type TokenAccounts = Awaited<
  ReturnType<Connection["getParsedTokenAccountsByOwner"]>
>;

const mocks = vi.hoisted(() => {
  const storedWalletId = { value: "phantom" as string | null };
  const provider = {
    connect: vi.fn(),
    disconnect: vi.fn(),
    on: vi.fn(),
    removeListener: vi.fn(),
    off: vi.fn(),
  };
  const solflareProvider = {
    connect: vi.fn(),
    disconnect: vi.fn(),
    on: vi.fn(),
    removeListener: vi.fn(),
    off: vi.fn(),
  };
  return {
    provider,
    solflareProvider,
    getStoredWalletId: vi.fn(() => storedWalletId.value),
    setStoredWalletId: vi.fn((id: string) => {
      storedWalletId.value = id;
    }),
    clearStoredWallet: vi.fn(() => {
      storedWalletId.value = null;
    }),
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

function makeTokenAccounts(amount: number): TokenAccounts {
  return {
    value: [
      {
        account: {
          data: {
            parsed: { info: { tokenAmount: { uiAmount: amount } } },
          },
        },
      },
    ],
  } as unknown as TokenAccounts;
}

function makeWrapper() {
  const store = configureStore({ reducer: { wallet: walletReducer } });
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <Provider store={store}>{children}</Provider>;
  };
}

describe("useWalletConnection switching", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    mocks.localStore.get.mockReturnValue(null);
    mocks.getStoredWalletId.mockImplementation(() => "phantom");
    mocks.setStoredWalletId.mockImplementation((id) => {
      mocks.getStoredWalletId.mockReturnValue(id);
    });
    mocks.clearStoredWallet.mockImplementation(() => {
      mocks.getStoredWalletId.mockReturnValue(null);
    });
    mocks.provider.connect.mockImplementation((options) =>
      options?.onlyIfTrusted
        ? Promise.reject(new Error("not trusted"))
        : Promise.resolve({ publicKey: { toString: () => addressA } }),
    );
    mocks.solflareProvider.connect.mockResolvedValue({
      publicKey: { toString: () => addressA },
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
});
