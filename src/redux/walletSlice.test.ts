import { describe, expect, it } from "vitest";
import reducer, {
  clearWalletAddress,
  selectWalletAddress,
  setWalletAddress,
} from "./walletSlice";

describe("walletSlice", () => {
  it("stores and clears the active wallet address", () => {
    const connected = reducer(undefined, setWalletAddress("wallet-1"));
    expect(connected.address).toBe("wallet-1");
    expect(reducer(connected, clearWalletAddress()).address).toBeNull();
    expect(reducer(undefined, setWalletAddress("")).address).toBeNull();
  });

  it("keeps selector reads safe for stores without wallet state", () => {
    expect(selectWalletAddress({})).toBeNull();
    expect(selectWalletAddress({ wallet: { address: "wallet-1" } })).toBe(
      "wallet-1",
    );
  });
});
