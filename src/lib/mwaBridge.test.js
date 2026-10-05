// @vitest-environment node
// jsdom's Uint8Array is a different realm from Node's, which breaks
// tweetnacl's signature checks, so this runs in plain Node with a stub store.
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
} from "@solana/web3.js";
import { Buffer } from "buffer";
import { getMwaProvider, isMwaAvailable } from "./mwaBridge";

const cap = vi.hoisted(() => ({ native: true, platform: "android" }));
const plugin = vi.hoisted(() => ({
  connect: vi.fn(),
  disconnect: vi.fn(),
  signTransaction: vi.fn(),
}));

vi.mock("@capacitor/core", () => ({
  Capacitor: {
    isNativePlatform: () => cap.native,
    getPlatform: () => cap.platform,
  },
  registerPlugin: () => plugin,
}));

// Typed loosely: its publicKey starts as a bare `null` literal.
const provider = /** @type {any} */ (getMwaProvider());

/** @type {Map<string, string>} */
const store = new Map();
const localStorage = {
  getItem: (/** @type {string} */ k) => store.get(k) ?? null,
  setItem: (/** @type {string} */ k, /** @type {string} */ v) =>
    void store.set(k, v),
  removeItem: (/** @type {string} */ k) => void store.delete(k),
  clear: () => store.clear(),
};
vi.stubGlobal("localStorage", localStorage);

beforeEach(() => {
  cap.native = true;
  cap.platform = "android";
  Object.values(plugin).forEach((fn) => fn.mockReset());
  provider.publicKey = null;
  localStorage.clear();
});

describe("isMwaAvailable", () => {
  it("is true only in the native Android shell", () => {
    expect(isMwaAvailable()).toBe(true);
    cap.platform = "ios";
    expect(isMwaAvailable()).toBe(false);
    cap.native = false;
    cap.platform = "android";
    expect(isMwaAvailable()).toBe(false);
  });
});

describe("mwa provider", () => {
  it("is a singleton", () => {
    expect(getMwaProvider()).toBe(provider);
  });

  it("connects, exposes the public key and drops legacy tokens", async () => {
    const key = Keypair.generate().publicKey;
    localStorage.setItem("mwaAuthToken", "old");
    localStorage.setItem("mwaAuthCluster", "devnet");
    plugin.connect.mockResolvedValue({ publicKey: key.toBase58() });

    const result = await provider.connect();

    expect(result.publicKey).toBeInstanceOf(PublicKey);
    expect(result.publicKey.equals(key)).toBe(true);
    expect(provider.publicKey.equals(key)).toBe(true);
    expect(localStorage.getItem("mwaAuthToken")).toBeNull();
    expect(localStorage.getItem("mwaAuthCluster")).toBeNull();
  });

  it("clears the key on disconnect even when the native call fails", async () => {
    provider.publicKey = Keypair.generate().publicKey;
    localStorage.setItem("mwaAuthToken", "old");
    plugin.disconnect.mockRejectedValue(new Error("no session"));

    await expect(provider.disconnect()).rejects.toThrow("no session");
    expect(provider.publicKey).toBeNull();
    expect(localStorage.getItem("mwaAuthToken")).toBeNull();
  });

  it("round-trips a transaction through the native signer", async () => {
    const payer = Keypair.generate();
    const tx = new Transaction({
      feePayer: payer.publicKey,
      recentBlockhash: Keypair.generate().publicKey.toBase58(),
    }).add(
      SystemProgram.transfer({
        fromPubkey: payer.publicKey,
        toPubkey: Keypair.generate().publicKey,
        lamports: 1,
      }),
    );

    plugin.signTransaction.mockImplementation(
      async (/** @type {{ transaction: string }} */ { transaction }) => {
        const unsigned = Transaction.from(Buffer.from(transaction, "base64"));
        unsigned.sign(payer);
        return {
          signedTransaction: Buffer.from(unsigned.serialize()).toString(
            "base64",
          ),
        };
      },
    );

    const signed = await provider.signTransaction(tx);

    expect(plugin.signTransaction).toHaveBeenCalledWith({
      transaction: Buffer.from(
        tx.serialize({ requireAllSignatures: false, verifySignatures: false }),
      ).toString("base64"),
    });
    expect(signed).toBeInstanceOf(Transaction);
    expect(signed.verifySignatures()).toBe(true);
    expect(signed.signatures[0].publicKey.equals(payer.publicKey)).toBe(true);
  });
});
