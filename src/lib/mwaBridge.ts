// Wraps the native Android Mwa plugin (MwaPlugin.kt, using Solana Mobile's
// mobile-wallet-adapter) in the same shape as the injected providers in
// walletProviders.js: { publicKey, connect(), disconnect(),
// signTransaction() }. Injected wallets don't exist in a Capacitor WebView,
// and Mobile Wallet Adapter needs a native Activity.

import { registerPlugin, Capacitor } from "@capacitor/core";
import { Buffer } from "buffer";
import type { PublicKey, Transaction } from "@solana/web3.js";
import { localStore } from "./safeStorage";

const Mwa = registerPlugin<{
  connect(): Promise<{ publicKey: string }>;
  disconnect(): Promise<void>;
  signTransaction(options: {
    transaction: string;
  }): Promise<{ signedTransaction: string }>;
}>("Mwa");

// MWA authorization tokens are network-bound. Keep them only in the native
// adapter instance for the current app process; never revive a token saved by
// an older build, which may be for Devnet or Testnet.
function clearLegacyAuthTokens() {
  localStore.remove("mwaAuthToken");
  localStore.remove("mwaAuthCluster");
}

// Only in the Capacitor Android build, never in a browser.
export function isMwaAvailable() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
}

// A singleton object shaped like the Phantom/Solflare provider so it can
// drop straight into WALLET_PROVIDERS.mwa.getProvider().
const mwaProvider: {
  publicKey: PublicKey | null;
  connect(): Promise<{ publicKey: PublicKey }>;
  disconnect(): Promise<void>;
  signTransaction(transaction: Transaction): Promise<Transaction>;
} = {
  publicKey: null,

  async connect() {
    clearLegacyAuthTokens();
    const result = await Mwa.connect();
    // result: { publicKey: "<base58>" }
    const { PublicKey } = await import("@solana/web3.js");
    const publicKey = new PublicKey(result.publicKey);
    this.publicKey = publicKey;
    return { publicKey };
  },

  async disconnect() {
    try {
      await Mwa.disconnect();
    } finally {
      clearLegacyAuthTokens();
      this.publicKey = null;
    }
  },

  // Same contract as the injected providers: returns the transaction with
  // this wallet's signature added. Signs only; the caller sends it.
  async signTransaction(transaction: Transaction) {
    const serialized = transaction.serialize({
      requireAllSignatures: false,
      verifySignatures: false,
    });
    const base64Tx = Buffer.from(serialized).toString("base64");

    const result = await Mwa.signTransaction({
      transaction: base64Tx,
    });

    const { Transaction } = await import("@solana/web3.js");
    const signedBytes = Buffer.from(result.signedTransaction, "base64");
    return Transaction.from(signedBytes);
  },
};

export function getMwaProvider() {
  return mwaProvider;
}
