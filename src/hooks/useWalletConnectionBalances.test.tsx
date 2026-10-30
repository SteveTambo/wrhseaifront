import React from "react";
import { Connection } from "@solana/web3.js";
import { act, renderHook } from "@testing-library/react";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { describe, expect, it, vi } from "vitest";
import walletReducer from "../redux/walletSlice";
import useWalletConnectionBalances from "./useWalletConnectionBalances";

vi.mock("../config", () => ({
  config: {
    solanaRpc: "https://rpc.example",
    usdcMintAddress: "11111111111111111111111111111111",
    hbxMintAddress: "11111111111111111111111111111111",
  },
}));

const address = "11111111111111111111111111111112";
const accounts = {
  value: [
    {
      account: {
        data: { parsed: { info: { tokenAmount: { uiAmount: 12 } } } },
      },
    },
  ],
} as unknown as Awaited<
  ReturnType<Connection["getParsedTokenAccountsByOwner"]>
>;

describe("useWalletConnectionBalances", () => {
  it("retries balance requests after a transient fetch failure", async () => {
    vi.spyOn(Connection.prototype, "getParsedTokenAccountsByOwner")
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockImplementation(async () => accounts);
    const store = configureStore({ reducer: { wallet: walletReducer } });
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <Provider store={store}>{children}</Provider>
    );
    const { result } = renderHook(() => useWalletConnectionBalances(address), {
      wrapper,
    });

    await act(async () => result.current.refreshBalances(address));

    expect(result.current.usdcBalance).toBe(12);
    expect(result.current.hbxBalance).toBe(12);
  });
});
