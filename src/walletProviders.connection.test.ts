// walletProviders: choosing the active wallet and connecting it before a
// signature is needed (ensureConnected), which checkout relies on.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./lib/mwaBridge", () => ({
  isMwaAvailable: vi.fn(() => false),
  getMwaProvider: vi.fn(() => null),
}));

import {
  clearStoredWallet,
  ensureConnected,
  getActiveProvider,
  getStoredWalletId,
  setStoredWalletId,
  type WalletProvider,
} from "./walletProviders";

const ADDRESS = "7YttLkHDoNj9wyDur5pM1ejNaAvT9X4eqaYcHQqtj2G5";

type Injected = { phantom?: unknown; solana?: unknown; solflare?: unknown };
const injected = window as unknown as Injected;

function fakeProvider(overrides: Partial<WalletProvider> = {}) {
  return {
    isPhantom: true,
    publicKey: null,
    connect: vi.fn(async () => ({ publicKey: { toString: () => ADDRESS } })),
    disconnect: vi.fn(async () => {}),
    signTransaction: vi.fn(async (transaction: unknown) => transaction),
    ...overrides,
  } as unknown as WalletProvider;
}

function installPhantom(provider: WalletProvider) {
  injected.phantom = { solana: provider };
}

beforeEach(() => {
  clearStoredWallet();
});

afterEach(() => {
  delete injected.phantom;
  delete injected.solana;
  delete injected.solflare;
  clearStoredWallet();
});

describe("getActiveProvider", () => {
  it("is null until a wallet has been chosen", () => {
    installPhantom(fakeProvider());
    expect(getActiveProvider()).toBeNull();
  });

  it("is null for a stored id this build does not know", () => {
    setStoredWalletId("backpack");
    expect(getActiveProvider()).toBeNull();
  });

  it("is null when the chosen wallet is no longer installed", () => {
    setStoredWalletId("phantom");
    expect(getActiveProvider()).toBeNull();
  });

  it("returns the injected provider of the chosen wallet", () => {
    const provider = fakeProvider();
    installPhantom(provider);
    setStoredWalletId("phantom");
    expect(getStoredWalletId()).toBe("phantom");
    expect(getActiveProvider()).toBe(provider);
  });

  it("finds Phantom at window.solana when it is the only wallet", () => {
    const provider = fakeProvider();
    injected.solana = provider;
    setStoredWalletId("phantom");
    expect(getActiveProvider()).toBe(provider);
  });

  it("ignores window.solana when it is not Phantom", () => {
    injected.solana = fakeProvider({ isPhantom: false });
    setStoredWalletId("phantom");
    expect(getActiveProvider()).toBeNull();
  });

  it("finds Solflare only when it identifies itself", () => {
    const provider = fakeProvider({ isPhantom: false, isSolflare: true });
    injected.solflare = provider;
    setStoredWalletId("solflare");
    expect(getActiveProvider()).toBe(provider);

    injected.solflare = fakeProvider({ isPhantom: false });
    expect(getActiveProvider()).toBeNull();
  });
});

describe("ensureConnected", () => {
  it("throws wallet_not_installed for an unknown wallet id", async () => {
    await expect(ensureConnected("backpack", ADDRESS)).rejects.toThrow(
      "wallet_not_installed",
    );
  });

  it("throws wallet_not_installed when the extension is missing", async () => {
    await expect(ensureConnected("phantom", ADDRESS)).rejects.toThrow(
      "wallet_not_installed",
    );
  });

  it("does not prompt again when the wallet is already on the expected account", async () => {
    const provider = fakeProvider({
      publicKey: { toString: () => ADDRESS } as WalletProvider["publicKey"],
    });
    installPhantom(provider);
    await expect(ensureConnected("phantom", ADDRESS)).resolves.toBe(provider);
    expect(provider.connect).not.toHaveBeenCalled();
  });

  it("connects when the wallet is not yet connected", async () => {
    const provider = fakeProvider();
    installPhantom(provider);
    await expect(ensureConnected("phantom", ADDRESS)).resolves.toBe(provider);
    expect(provider.connect).toHaveBeenCalledTimes(1);
  });

  it("falls back to the provider's own key when connect returns none", async () => {
    const provider = fakeProvider({
      connect: vi.fn(async () => {
        provider.publicKey = {
          toString: () => ADDRESS,
        } as WalletProvider["publicKey"];
      }),
    });
    installPhantom(provider);
    await expect(ensureConnected("phantom", ADDRESS)).resolves.toBe(provider);
  });

  it("throws wallet_connect_failed when no key comes back", async () => {
    installPhantom(fakeProvider({ connect: vi.fn(async () => undefined) }));
    await expect(ensureConnected("phantom", ADDRESS)).rejects.toThrow(
      "wallet_connect_failed",
    );
  });

  it("throws wallet_account_mismatch when another account is selected", async () => {
    installPhantom(
      fakeProvider({
        connect: vi.fn(async () => ({
          publicKey: { toString: () => "someone-else" },
        })) as unknown as WalletProvider["connect"],
      }),
    );
    await expect(ensureConnected("phantom", ADDRESS)).rejects.toThrow(
      "wallet_account_mismatch",
    );
  });
});
