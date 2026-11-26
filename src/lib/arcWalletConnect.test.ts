import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  init: vi.fn(),
  provider: {
    session: null as unknown,
    disconnect: vi.fn(),
    request: vi.fn(),
    enable: vi.fn(),
    connect: vi.fn(),
    setDefaultChain: vi.fn(),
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
  sessionIncludesArc,
} from "./arcWalletConnect";

const ARC_SESSION = {
  namespaces: {
    eip155: {
      accounts: ["eip155:5042002:0x1111111111111111111111111111111111111111"],
      chains: ["eip155:5042002"],
    },
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.provider.session = null;
  mocks.provider.disconnect.mockResolvedValue(undefined);
  mocks.init.mockResolvedValue(mocks.provider);
});

describe("Arc WalletConnect pairing", () => {
  it("proposes Ethereum and Arc Testnet with a numeric Arc RPC map", async () => {
    const rpcUrl = "https://arc-testnet.g.alchemy.com/v2/test-key";
    const provider = await createArcWalletConnectProvider("project-id", rpcUrl);

    await provider.connect();
    expect(mocks.provider.connect).toHaveBeenCalledWith({
      optionalNamespaces: {
        eip155: expect.objectContaining({
          chains: ["eip155:1", "eip155:5042002"],
          rpcMap: { "5042002": rpcUrl },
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

  it("ignores leftover sessions WalletConnect already deleted", async () => {
    mocks.provider.session = { topic: "stale-session" };
    mocks.provider.disconnect.mockRejectedValueOnce(
      new Error("No matching key. session topic doesn't exist: stale-session"),
    );

    await expect(
      createArcWalletConnectProvider("project-id", "https://arc.example/rpc"),
    ).resolves.toMatchObject({ disconnect: expect.any(Function) });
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

describe("Arc WalletConnect request routing", () => {
  it("does not target Arc for chain reads before the session includes it", async () => {
    mocks.provider.request.mockResolvedValue("0x1");
    const provider = await createArcWalletConnectProvider(
      "project-id",
      "https://arc.example/rpc",
    );

    await expect(provider.request({ method: "eth_chainId" })).resolves.toBe(
      "0x1",
    );
    expect(mocks.provider.request).toHaveBeenCalledWith({
      method: "eth_chainId",
    });
  });

  it("adds and switches Arc on the approved session chain", async () => {
    mocks.provider.request.mockResolvedValue(null);
    const provider = await createArcWalletConnectProvider(
      "project-id",
      "https://arc.example/rpc",
    );
    const addParams = [
      {
        chainId: "0x4cef52",
        chainName: "Arc Testnet",
        rpcUrls: ["https://arc.example/rpc"],
      },
    ];

    await provider.request({
      method: "wallet_addEthereumChain",
      params: addParams,
    });
    await provider.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: "0x4cef52" }],
    });

    expect(mocks.provider.request).toHaveBeenNthCalledWith(1, {
      method: "wallet_addEthereumChain",
      params: addParams,
    });
    expect(mocks.provider.request).toHaveBeenNthCalledWith(2, {
      method: "wallet_switchEthereumChain",
      params: [{ chainId: "0x4cef52" }],
    });
    expect(mocks.provider.setDefaultChain).toHaveBeenCalledWith(
      "eip155:5042002",
    );
  });

  it("targets Arc for payment methods after the session includes it", async () => {
    mocks.provider.session = ARC_SESSION;
    mocks.provider.request.mockResolvedValue("0xhash");
    const provider = await createArcWalletConnectProvider(
      "project-id",
      "https://arc.example/rpc",
    );

    await provider.request({
      method: "wallet_sendCalls",
      params: [{ id: "batch" }],
    });
    expect(mocks.provider.request).toHaveBeenCalledWith(
      { method: "wallet_sendCalls", params: [{ id: "batch" }] },
      "eip155:5042002",
    );
  });

  it("recognizes an Arc account in the WalletConnect session", () => {
    expect(sessionIncludesArc(ARC_SESSION)).toBe(true);
    expect(
      sessionIncludesArc({
        namespaces: {
          eip155: { accounts: ["eip155:1:0x1"], chains: ["eip155:1"] },
        },
      }),
    ).toBe(false);
  });
});
