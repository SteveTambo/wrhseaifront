import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  init: vi.fn(),
  provider: {
    session: null as { topic: string } | null,
    disconnect: vi.fn(),
    request: vi.fn(),
    enable: vi.fn(),
    connect: vi.fn(),
    on: vi.fn(),
    off: vi.fn(),
  },
}));

vi.mock("@walletconnect/universal-provider", () => ({
  UniversalProvider: { init: mocks.init },
}));

import {
  beginArcWalletConnectPairing,
  createArcWalletConnectProvider,
} from "./arcWalletConnect";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.provider.session = null;
  mocks.init.mockResolvedValue(mocks.provider);
});

describe("Arc WalletConnect pairing", () => {
  it("requests only Arc Testnet and uses IVANA's wallet RPC", async () => {
    const rpcUrl = "https://arc-testnet.g.alchemy.com/v2/test-key";
    const provider = await createArcWalletConnectProvider("project-id", rpcUrl);

    await provider.connect();
    expect(mocks.provider.connect).toHaveBeenCalledWith({
      optionalNamespaces: {
        eip155: expect.objectContaining({
          chains: ["eip155:5042002"],
          rpcMap: { "eip155:5042002": rpcUrl },
        }),
      },
    });
  });

  it("does not call WalletConnect disconnect before a session exists", async () => {
    const provider = await createArcWalletConnectProvider(
      "project-id",
      "https://arc.example/rpc",
    );

    await expect(provider.disconnect()).resolves.toBeUndefined();
    expect(mocks.provider.disconnect).not.toHaveBeenCalled();
  });

  it("returns the approved session account for eth_requestAccounts", async () => {
    const accounts = ["0x1111111111111111111111111111111111111111"];
    mocks.provider.enable.mockResolvedValue(accounts);
    const provider = await createArcWalletConnectProvider(
      "project-id",
      "https://arc.example/rpc",
    );

    await expect(
      provider.request({ method: "eth_requestAccounts" }),
    ).resolves.toEqual(accounts);
    expect(mocks.provider.enable).toHaveBeenCalledOnce();
    expect(mocks.provider.request).not.toHaveBeenCalled();
  });

  it("disconnects an established WalletConnect session", async () => {
    const provider = await createArcWalletConnectProvider(
      "project-id",
      "https://arc.example/rpc",
    );
    mocks.provider.session = { topic: "approved-session" };

    await provider.disconnect();
    expect(mocks.provider.disconnect).toHaveBeenCalledOnce();
  });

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
