// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { beforeEach, describe, expect, it } from "vitest";
import {
  clearSavedWalletAddress,
  clearStoredWallet,
  readSavedWalletAddress,
  saveWalletAddress,
  setStoredWalletId,
} from "./walletProviders";

const ADDRESS = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

// A wallet address ties a person to an on-chain identity, so it must not
// outlive the tab, except for the Android mobile wallet adapter, which cannot
// reconnect without it.
describe("saved wallet address", () => {
  it("lives in sessionStorage only for an extension wallet", () => {
    setStoredWalletId("phantom");
    saveWalletAddress(ADDRESS);
    expect(sessionStorage.getItem("walletAddress")).toBe(ADDRESS);
    expect(localStorage.getItem("walletAddress")).toBeNull();
    expect(readSavedWalletAddress()).toBe(ADDRESS);
  });

  it("is gone in a new session", () => {
    setStoredWalletId("phantom");
    saveWalletAddress(ADDRESS);
    sessionStorage.clear();
    expect(readSavedWalletAddress()).toBeNull();
  });

  it("is also kept on the device for the mobile wallet adapter", () => {
    setStoredWalletId("mwa");
    saveWalletAddress(ADDRESS);
    sessionStorage.clear();
    expect(readSavedWalletAddress()).toBe(ADDRESS);
  });

  it("removes an address an earlier version left in localStorage", () => {
    setStoredWalletId("phantom");
    localStorage.setItem("walletAddress", ADDRESS);
    expect(readSavedWalletAddress()).toBeNull();
    expect(localStorage.getItem("walletAddress")).toBeNull();
  });

  it("is cleared from both stores on disconnect", () => {
    setStoredWalletId("mwa");
    saveWalletAddress(ADDRESS);
    clearSavedWalletAddress();
    expect(sessionStorage.getItem("walletAddress")).toBeNull();
    expect(localStorage.getItem("walletAddress")).toBeNull();

    saveWalletAddress(ADDRESS);
    clearStoredWallet();
    expect(readSavedWalletAddress()).toBeNull();
    expect(localStorage.getItem("walletProviderId")).toBeNull();
  });
});
