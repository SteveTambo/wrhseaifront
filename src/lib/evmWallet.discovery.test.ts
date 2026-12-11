import { afterEach, describe, expect, it, vi } from "vitest";
import {
  connectEvmWallet,
  discoverEvmWallets,
  evmAccountOnChain,
  restoreEvmAccount,
} from "./evmWallet";

const account = "0x1111111111111111111111111111111111111111";
const otherAccount = "0x2222222222222222222222222222222222222222";
type Handlers = Record<string, (params?: unknown[]) => unknown>;
function provider(handlers: Handlers = {}) {
  const calls: Array<{ method: string; params?: unknown[] }> = [];
  return {
    calls,
    request: vi.fn(
      async ({ method, params }: { method: string; params?: unknown[] }) => {
        calls.push({ method, params });
        const handler = handlers[method];
        if (!handler)
          throw Object.assign(new Error("unsupported"), { code: 4200 });
        return handler(params);
      },
    ),
  };
}
// A wallet extension answering EIP-6963 discovery, as MetaMask or Phantom do.
function announceOnRequest(
  info: { uuid: string; name: string; rdns?: string; icon?: string },
  wallet: ReturnType<typeof provider>,
) {
  const answer = () =>
    window.dispatchEvent(
      new CustomEvent("eip6963:announceProvider", {
        detail: { info, provider: wallet },
      }),
    );
  window.addEventListener("eip6963:requestProvider", answer);
  return () => window.removeEventListener("eip6963:requestProvider", answer);
}
const globals = window as Window & {
  ethereum?: unknown;
  phantom?: { ethereum?: unknown };
};
const cleanups: Array<() => void> = [];
afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup());
  delete globals.ethereum;
  delete globals.phantom;
});

describe("finding the buyer's EVM wallets", () => {
  it("lists every announced wallet once, Phantom first", async () => {
    const metamask = provider();
    const phantom = provider();
    cleanups.push(
      announceOnRequest({ uuid: "mm", name: "MetaMask" }, metamask),
      announceOnRequest(
        { uuid: "ph", name: "Phantom", rdns: "app.phantom", icon: "data:," },
        phantom,
      ),
    );
    // The same providers are also injected the legacy way; they must not appear twice.
    globals.ethereum = metamask;
    globals.phantom = { ethereum: phantom };
    const wallets = await discoverEvmWallets(0);
    expect(wallets.map((wallet) => wallet.name)).toEqual([
      "Phantom",
      "MetaMask",
    ]);
    expect(wallets[0]).toMatchObject({ id: "ph", recommended: true });
  });

  it("falls back to the injected providers when nothing announces itself", async () => {
    const legacy = provider();
    const phantom = provider();
    globals.ethereum = legacy;
    globals.phantom = { ethereum: phantom };
    const wallets = await discoverEvmWallets(0);
    expect(wallets.map((wallet) => [wallet.id, wallet.name])).toEqual([
      ["phantom", "Phantom"],
      ["window.ethereum", "Browser wallet"],
    ]);
  });

  it("finds nothing when no wallet is installed", async () => {
    expect(await discoverEvmWallets(0)).toEqual([]);
  });
});

describe("restoring a connection after a reload", () => {
  it("returns the account the wallet already approved, without a popup", async () => {
    const wallet = provider({ eth_accounts: () => [account] });
    expect(
      await restoreEvmAccount({ id: "ph", name: "Phantom", provider: wallet }),
    ).toBe(account);
    expect(wallet.calls.map((call) => call.method)).toEqual(["eth_accounts"]);
  });

  it("returns null when the site is not connected", async () => {
    const wallet = provider({ eth_accounts: () => [] });
    expect(
      await restoreEvmAccount({ id: "ph", name: "Phantom", provider: wallet }),
    ).toBeNull();
  });

  it("only treats the wallet's active first account as connected", async () => {
    const wallet = provider({
      eth_accounts: () => [otherAccount, account],
      eth_chainId: () => "0x4cef52",
    });
    await restoreEvmAccount({
      id: "metamask",
      name: "MetaMask",
      provider: wallet,
    });

    await expect(
      evmAccountOnChain({ chainId: 5042002 }, account),
    ).resolves.toBe(false);
    await expect(
      evmAccountOnChain({ chainId: 5042002 }, otherAccount),
    ).resolves.toBe(true);
  });
});

describe("connecting to a network the wallet does not know yet", () => {
  const amoy = {
    chain: "evm:80002",
    chainId: 80002,
    name: "Polygon Amoy",
    rpcUrl: "https://rpc-amoy.polygon.technology",
    explorerUrl: "https://amoy.polygonscan.com",
    nativeCurrency: { name: "POL", symbol: "POL", decimals: 18 },
    testnet: true,
  } as never;

  it("adds the network with its own currency and explorer, then connects", async () => {
    let current = "0x1";
    const wallet = provider({
      eth_requestAccounts: () => [account],
      eth_chainId: () => current,
      wallet_switchEthereumChain: () => {
        throw Object.assign(new Error("Unrecognized chain"), { code: 4902 });
      },
      wallet_addEthereumChain: () => {
        current = "0x13882";
        return null;
      },
    });
    const found = await connectEvmWallet(amoy, {
      id: "ph",
      name: "Phantom",
      provider: wallet,
    });
    expect(found).toBe(account);
    const added = wallet.calls.find(
      (call) => call.method === "wallet_addEthereumChain",
    );
    expect(added?.params?.[0]).toMatchObject({
      chainId: "0x13882",
      chainName: "Polygon Amoy",
      nativeCurrency: { symbol: "POL" },
      rpcUrls: ["https://rpc-amoy.polygon.technology"],
      blockExplorerUrls: ["https://amoy.polygonscan.com"],
    });
  });

  it("passes on any other refusal to switch", async () => {
    const wallet = provider({
      eth_requestAccounts: () => [account],
      eth_chainId: () => "0x1",
      wallet_switchEthereumChain: () => {
        throw Object.assign(new Error("User rejected"), { code: 4001 });
      },
    });
    await expect(
      connectEvmWallet(amoy, { id: "ph", name: "Phantom", provider: wallet }),
    ).rejects.toThrow(/User rejected/);
    expect(
      wallet.calls.some((call) => call.method === "wallet_addEthereumChain"),
    ).toBe(false);
  });

  it("refuses a network checkout does not support", async () => {
    await expect(
      connectEvmWallet(
        {
          chain: "evm:1",
          chainId: 1,
          name: "Ethereum",
          rpcUrl: "https://x",
        } as never,
        { id: "ph", name: "Phantom", provider: provider() },
      ),
    ).rejects.toThrow(/not supported/);
  });

  it("refuses a wallet that returns no account", async () => {
    const wallet = provider({ eth_requestAccounts: () => [] });
    await expect(
      connectEvmWallet(amoy, { id: "ph", name: "Phantom", provider: wallet }),
    ).rejects.toThrow(/No EVM wallet account/);
  });
});
