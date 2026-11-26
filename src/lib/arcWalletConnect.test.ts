import { describe, expect, it, vi } from "vitest";
import { beginArcWalletConnectPairing } from "./arcWalletConnect";

describe("Arc WalletConnect pairing", () => {
  it("returns the displayed pairing URI and removes its one-shot listener", async () => {
    let displayUri: ((uri: string) => void) | undefined;
    const provider = {
      connect: vi.fn(async () => {
        displayUri?.("wc:pairing-topic@2?relay-protocol=irn");
      }),
      on: vi.fn((_event: "display_uri", listener: (uri: string) => void) => {
        displayUri = listener;
      }),
      off: vi.fn(() => {
        displayUri = undefined;
      }),
    };

    const pairing = beginArcWalletConnectPairing(provider);
    await expect(pairing.uri).resolves.toBe(
      "wc:pairing-topic@2?relay-protocol=irn",
    );
    await expect(pairing.connected).resolves.toBeUndefined();
    expect(provider.off).toHaveBeenCalledOnce();
    expect(displayUri).toBeUndefined();
  });

  it("rejects URI generation when WalletConnect cannot connect", async () => {
    const error = new Error("Pairing failed");
    const provider = {
      connect: vi.fn().mockRejectedValue(error),
      on: vi.fn(),
      off: vi.fn(),
    };

    const pairing = beginArcWalletConnectPairing(provider);
    const connected = expect(pairing.connected).rejects.toBe(error);
    await expect(pairing.uri).rejects.toBe(error);
    await connected;
    expect(provider.off).toHaveBeenCalledOnce();
  });
});
