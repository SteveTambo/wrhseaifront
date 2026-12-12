import type { PaymentChain } from "../api/multichainApi";
import i18n from "../i18n";

export type InjectedProvider = {
  request(input: { method: string; params?: unknown[] }): Promise<unknown>;
  on?(event: string, handler: (...args: unknown[]) => void): void;
  off?(event: string, handler: (...args: unknown[]) => void): void;
  removeListener?(event: string, handler: (...args: unknown[]) => void): void;
};
export type EvmWallet = {
  id: string;
  name: string;
  icon?: string;
  provider: InjectedProvider;
  recommended?: boolean;
  brand?: "phantom" | "metamask" | "local-test" | "other";
};

// Base, Polygon, their testnets and the two local test chains. The server only
// offers chains a merchant has enabled; this is a second, client-side guard.
export const SUPPORTED_EVM_CHAIN_IDS = [
  8453, 137, 84532, 80002, 5042, 5042002, 31337, 31338,
];
const PHANTOM_RDNS = "app.phantom";
const METAMASK_RDNS = "io.metamask";
const NETWORK_NAMES: Record<number, string> = {
  8453: "Base",
  137: "Polygon",
  84532: "Base Sepolia",
  80002: "Polygon Amoy",
  5042: "Arc",
  5042002: "Arc Testnet",
};

const LOCAL_WALLET_ID = "local-test";
const localWalletEnabled = () =>
  import.meta.env.DEV &&
  import.meta.env.VITE_LOCAL_EVM_WALLET === "true" &&
  ["localhost", "127.0.0.1"].includes(window.location.hostname);

// Public USDC contracts for networks used by WRHSE checkout, plus Ethereum
// mainnet for displaying an existing MetaMask balance there.
const USDC_TOKEN_ADDRESSES: Record<number, string> = {
  1: "0xA0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
  8453: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  137: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359",
  84532: "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
  80002: "0x41E94Eb019C0762f9Bfcf9Fb1E58725BfB0e7582",
  5042: "0x3600000000000000000000000000000000000000",
  5042002: "0x3600000000000000000000000000000000000000",
};

/** Reads the connected account's USDC balance on its currently selected network. */
export async function readEvmUsdcBalance(
  provider: InjectedProvider,
  address: string,
): Promise<number | null> {
  if (!/^0x[0-9a-fA-F]{40}$/.test(address))
    throw new Error("The connected wallet returned an invalid EVM address.");

  const chainId = Number(await provider.request({ method: "eth_chainId" }));
  if (!Number.isSafeInteger(chainId) || chainId <= 0)
    throw new Error("The connected wallet returned an invalid chain ID.");
  const tokenAddress = USDC_TOKEN_ADDRESSES[chainId];
  if (!tokenAddress) return null;

  const owner = address.slice(2).toLowerCase().padStart(64, "0");
  const [balanceResult, decimalsResult] = await Promise.all([
    provider.request({
      method: "eth_call",
      params: [{ to: tokenAddress, data: `0x70a08231${owner}` }, "latest"],
    }),
    provider.request({
      method: "eth_call",
      params: [{ to: tokenAddress, data: "0x313ce567" }, "latest"],
    }),
  ]);
  if (
    typeof balanceResult !== "string" ||
    !/^0x[0-9a-fA-F]+$/.test(balanceResult) ||
    typeof decimalsResult !== "string" ||
    !/^0x[0-9a-fA-F]+$/.test(decimalsResult)
  )
    throw new Error("The USDC contract returned invalid balance data.");

  const decimals = Number(BigInt(decimalsResult));
  if (!Number.isSafeInteger(decimals) || decimals < 0 || decimals > 36)
    throw new Error("The USDC contract returned invalid decimal places.");

  const balance = Number(BigInt(balanceResult)) / 10 ** decimals;
  if (!Number.isFinite(balance))
    throw new Error("The USDC contract returned an invalid balance.");
  return balance;
}

// The wallet the buyer picked; every later request (approval, payment,
// account re-check) must go to the same one, not whichever owns window.ethereum.
let selected: InjectedProvider | null = null;

/** EIP-6963 discovery, so MetaMask, Rabby, Coinbase etc. can coexist. */
export function discoverEvmWallets(waitMs = 300): Promise<EvmWallet[]> {
  return new Promise((resolve) => {
    const found = new Map<string, EvmWallet>();
    const onAnnounce = (event: Event) => {
      const { info, provider } = (
        event as CustomEvent<{
          info: { uuid: string; name: string; icon?: string; rdns?: string };
          provider: InjectedProvider;
        }>
      ).detail;
      if (info?.uuid && typeof provider?.request === "function")
        found.set(info.uuid, {
          id: info.uuid,
          name: info.name,
          icon: info.icon,
          provider,
          recommended: info.rdns === PHANTOM_RDNS,
          brand:
            info.rdns === PHANTOM_RDNS
              ? "phantom"
              : info.rdns === METAMASK_RDNS
                ? "metamask"
                : "other",
        });
    };
    window.addEventListener("eip6963:announceProvider", onAnnounce);
    window.dispatchEvent(new Event("eip6963:requestProvider"));
    setTimeout(() => {
      window.removeEventListener("eip6963:announceProvider", onAnnounce);
      const legacy = (window as Window & { ethereum?: InjectedProvider })
        .ethereum;
      // Phantom's EVM provider, when it has not announced itself.
      const phantom = (
        window as Window & { phantom?: { ethereum?: InjectedProvider } }
      ).phantom?.ethereum;
      if (
        phantom?.request &&
        ![...found.values()].some((w) => w.provider === phantom)
      )
        found.set("phantom", {
          id: "phantom",
          name: "Phantom",
          provider: phantom,
          recommended: true,
          brand: "phantom",
        });
      // Wallets that predate EIP-6963 only expose window.ethereum.
      if (
        legacy?.request &&
        ![...found.values()].some((w) => w.provider === legacy)
      ) {
        const isMetaMask = Boolean(
          (legacy as InjectedProvider & { isMetaMask?: boolean }).isMetaMask,
        );
        found.set(isMetaMask ? "metamask" : "window.ethereum", {
          id: isMetaMask ? "metamask" : "window.ethereum",
          name: isMetaMask ? "MetaMask" : "Browser wallet",
          provider: legacy,
          brand: isMetaMask ? "metamask" : "other",
        });
      }
      if (localWalletEnabled() && found.size === 0)
        found.set(LOCAL_WALLET_ID, {
          id: LOCAL_WALLET_ID,
          name: "Local test account",
          provider: localTestProvider(),
          brand: "local-test",
        });
      // Phantom first: it is the recommended wallet for WRHSE.
      resolve(
        [...found.values()].sort(
          (a, b) => Number(!!b.recommended) - Number(!!a.recommended),
        ),
      );
    }, waitMs);
  });
}

export function injected(): InjectedProvider {
  if (selected) return selected;
  const provider = (window as Window & { ethereum?: InjectedProvider })
    .ethereum;
  if (!provider && localWalletEnabled()) return localTestProvider();
  if (!provider?.request)
    throw new Error(i18n.t("ui.evmWalletProvider.openThisCheckoutInAn"));
  return provider;
}
// Local Ganache nodes: 31337 stands in for Base, 31338 for Polygon.
const LOCAL_RPC: Record<number, string> = {
  31337: "http://127.0.0.1:8545",
  31338: "http://127.0.0.1:8546",
};
function localTestProvider(): InjectedProvider {
  let current = 31337;
  {
    // Explicit local test mode only, using unlocked Ganache test accounts.
    return {
      async request({ method, params = [] }) {
        if (
          ["wallet_switchEthereumChain", "wallet_addEthereumChain"].includes(
            method,
          )
        ) {
          const requested = Number(
            (params[0] as { chainId?: string })?.chainId,
          );
          if (!LOCAL_RPC[requested])
            throw new Error(
              i18n.t("ui.evmWalletProvider.localTestWalletSupportsOnly"),
            );
          current = requested;
          return null;
        }
        const response = await fetch(LOCAL_RPC[current], {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            method: method === "eth_requestAccounts" ? "eth_accounts" : method,
            params,
          }),
        });
        const result = await response.json();
        if (result.error)
          throw new Error(
            result.error.message || "Local test wallet request failed.",
          );
        // Select one test payer; other unlocked addresses are settlement wallets.
        return ["eth_accounts", "eth_requestAccounts"].includes(method)
          ? result.result.slice(0, 1)
          : result.result;
      },
    };
  }
}
/**
 * The account a wallet has already approved for this site, without opening any popup. Used to
 * restore the connection after a reload.
 */
/** A failure before anything was sent to the wallet: no money can have moved. */
export class NothingSentError extends Error {
  readonly notSent = true;
}

/**
 * Throws, with a plain message, unless `account` holds `neededUnits` of the chain's USDC and
 * some gas. Read through the buyer's own wallet, so it needs no extra network access. Checkout
 * runs it first, before a quote is requested or anything is shown as sent.
 */
export async function checkEvmFunds(
  chain: { chainId?: number; tokenIdentifier?: string; name?: string },
  account: string,
  neededUnits: bigint,
  rpc: InjectedProvider = injected(),
) {
  const { BrowserProvider, Contract, formatUnits } = await import("ethers");
  if (!chain.tokenIdentifier) return;
  const provider = new BrowserProvider(rpc);
  const reader = new Contract(
    chain.tokenIdentifier,
    ["function balanceOf(address) view returns (uint256)"],
    provider,
  );
  const [usdc, gas] = await Promise.all([
    reader.balanceOf(account) as Promise<bigint>,
    provider.getBalance(account),
  ]);
  const place =
    chain.name ||
    NETWORK_NAMES[chain.chainId || 0] ||
    i18n.t("ui.evmWalletProvider.thisNetwork");
  if (usdc < neededUnits)
    throw new NothingSentError(
      i18n.t("ui.evmWalletProvider.yourWalletHasUsdcOn", {
        have: formatUnits(usdc, 6),
        place,
        need: formatUnits(neededUnits, 6),
      }),
    );
  if (gas === 0n)
    throw new NothingSentError(
      i18n.t(
        chain.chainId === 5042 || chain.chainId === 5042002
          ? "ui.evmWalletProvider.yourWalletHasNoArcGas"
          : "ui.evmWalletProvider.yourWalletHasNoGasOn",
        { place },
      ),
    );
}

/** True when this site already has `address` selected on `chain`, without a wallet prompt. */
export async function evmAccountOnChain(
  chain: { chainId?: number },
  address: string,
) {
  if (!chain.chainId || !/^0x[0-9a-fA-F]{40}$/.test(address)) return false;
  try {
    const provider = injected();
    const [accounts, reported] = await Promise.all([
      provider.request({ method: "eth_accounts" }),
      provider.request({ method: "eth_chainId" }),
    ]);
    const connected =
      Array.isArray(accounts) &&
      typeof accounts[0] === "string" &&
      accounts[0].toLowerCase() === address.toLowerCase();
    return connected && Number(reported) === chain.chainId;
  } catch {
    return false;
  }
}

export async function restoreEvmAccount(wallet: EvmWallet) {
  selected = wallet.provider;
  const accounts = await wallet.provider.request({ method: "eth_accounts" });
  return Array.isArray(accounts) && /^0x[0-9a-fA-F]{40}$/.test(accounts[0])
    ? (accounts[0] as string)
    : null;
}
export async function connectEvmWallet(
  chain: PaymentChain,
  wallet?: EvmWallet,
) {
  if (wallet) selected = wallet.provider;
  return connectEvmProvider(chain, injected());
}

export async function connectEvmProvider(
  chain: PaymentChain,
  provider: InjectedProvider,
) {
  if (!SUPPORTED_EVM_CHAIN_IDS.includes(chain?.chainId || 0) || !chain.rpcUrl)
    throw new Error(i18n.t("ui.evmWalletProvider.thisPaymentNetworkIsNot"));
  const chainId = `0x${chain.chainId!.toString(16)}`;
  // Connect first: Phantom ignores a network switch until the site has been approved.
  const accounts = await provider.request({ method: "eth_requestAccounts" });
  if (!Array.isArray(accounts) || !/^0x[0-9a-fA-F]{40}$/.test(accounts[0]))
    throw new Error(i18n.t("ui.evmWalletProvider.noEvmWalletAccountWas"));
  // Wallets differ in how they spell the id (0x14a34, 0x14A34, 84532), so compare numbers.
  const onChain = async () =>
    Number(await provider.request({ method: "eth_chainId" })) === chain.chainId;
  if (!(await onChain())) {
    try {
      await provider.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId }],
      });
    } catch (error) {
      if ((error as { code?: number }).code !== 4902) throw error;
      await provider.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId,
            chainName: chain.name,
            nativeCurrency: chain.nativeCurrency ?? {
              name: "Ether",
              symbol: "ETH",
              decimals: 18,
            },
            rpcUrls: [chain.rpcUrl],
            ...(chain.explorerUrl
              ? { blockExplorerUrls: [chain.explorerUrl] }
              : {}),
          },
        ],
      });
    }
    // The wallet reports its new network a moment after the switch is approved.
    for (let attempt = 0; attempt < 10; attempt++) {
      if (await onChain()) return accounts[0] as string;
      await sleep(250);
    }
    const reported = await provider.request({ method: "eth_chainId" });
    throw new Error(
      i18n.t("ui.evmWalletProvider.yourWalletIsOnNetwork", {
        reported: String(reported),
        name: chain.name,
        chainId,
      }),
    );
  }
  return accounts[0] as string;
}
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Waits until the account has no unconfirmed transaction. A wallet can broadcast a transfer
 * and then lose its answer; until that transaction is mined, the chain does not show the
 * leg as paid, so sending again would pay it twice. An account with a pending transaction
 * has a pending nonce ahead of its latest one.
 */
export async function waitUntilWalletIdle(account: string, timeoutMs = 120000) {
  const rpc = injected();
  const count = async (tag: string) =>
    Number(
      await rpc.request({
        method: "eth_getTransactionCount",
        params: [account, tag],
      }),
    );
  const deadline = Date.now() + timeoutMs;
  while ((await count("pending")) > (await count("latest"))) {
    if (Date.now() > deadline)
      throw new Error(
        i18n.t("ui.evmWalletProvider.aTransactionFromYourWallet"),
      );
    await sleep(2000);
  }
}
