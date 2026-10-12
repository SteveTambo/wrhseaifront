import type { PaymentChain, EvmIntent } from "../api/multichainApi";

type InjectedProvider = {
  request(input: { method: string; params?: unknown[] }): Promise<unknown>;
};
export type EvmWallet = {
  id: string;
  name: string;
  icon?: string;
  provider: InjectedProvider;
  recommended?: boolean;
};

// Base, Polygon, their testnets and the two local test chains. The server only
// offers chains a merchant has enabled; this is a second, client-side guard.
export const SUPPORTED_EVM_CHAIN_IDS = [8453, 137, 84532, 80002, 31337, 31338];
const PHANTOM_RDNS = "app.phantom";
const NETWORK_NAMES: Record<number, string> = {
  8453: "Base",
  137: "Polygon",
  84532: "Base Sepolia",
  80002: "Polygon Amoy",
};

const LOCAL_WALLET_ID = "local-test";
const localWalletEnabled = () =>
  import.meta.env.DEV &&
  import.meta.env.VITE_LOCAL_EVM_WALLET === "true" &&
  ["localhost", "127.0.0.1"].includes(window.location.hostname);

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
        });
      // Wallets that predate EIP-6963 only expose window.ethereum.
      if (
        legacy?.request &&
        ![...found.values()].some((w) => w.provider === legacy)
      )
        found.set("window.ethereum", {
          id: "window.ethereum",
          name: "Browser wallet",
          provider: legacy,
        });
      if (localWalletEnabled() && found.size === 0)
        found.set(LOCAL_WALLET_ID, {
          id: LOCAL_WALLET_ID,
          name: "Local test account",
          provider: localTestProvider(),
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

function injected(): InjectedProvider {
  if (selected) return selected;
  const provider = (window as Window & { ethereum?: InjectedProvider })
    .ethereum;
  if (!provider && localWalletEnabled()) return localTestProvider();
  if (!provider?.request)
    throw new Error(
      "Open this checkout in an EVM wallet browser or install an EVM wallet extension.",
    );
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
              "Local test wallet supports only chains 31337 and 31338.",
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
) {
  const { BrowserProvider, Contract, formatUnits } = await import("ethers");
  if (!chain.tokenIdentifier) return;
  const provider = new BrowserProvider(injected());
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
    chain.name || NETWORK_NAMES[chain.chainId || 0] || "this network";
  if (usdc < neededUnits)
    throw new NothingSentError(
      `Your wallet has ${formatUnits(usdc, 6)} USDC on ${place} but this payment needs ${formatUnits(neededUnits, 6)}. Test USDC for ${place} is free at faucet.circle.com.`,
    );
  if (gas === 0n)
    throw new NothingSentError(
      `Your wallet has no gas on ${place}. Get a little free test ETH or POL for it from a faucet, then try again.`,
    );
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
  if (!SUPPORTED_EVM_CHAIN_IDS.includes(chain?.chainId || 0) || !chain.rpcUrl)
    throw new Error("This payment network is not supported.");
  if (wallet) selected = wallet.provider;
  const provider = injected();
  const chainId = `0x${chain.chainId!.toString(16)}`;
  // Connect first: Phantom ignores a network switch until the site has been approved.
  const accounts = await provider.request({ method: "eth_requestAccounts" });
  if (!Array.isArray(accounts) || !/^0x[0-9a-fA-F]{40}$/.test(accounts[0]))
    throw new Error("No EVM wallet account was returned.");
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
      `Your wallet is on network ${String(reported)}, not ${chain.name} (${chainId}). Switch to ${chain.name} in the wallet, then try again.`,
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
        "A transaction from your wallet is still pending. Wait for it to confirm, then try again.",
      );
    await sleep(2000);
  }
}

type Rpc = Pick<InjectedProvider, "request">;
// EIP-5792 errors raised before anything is submitted, where the right response is to
// fall back to separate transfers.
const BATCH_UNSUPPORTED = [4200, -32601, 5700, 5710, 5740, 5750, 5760];
const codeOf = (error: unknown) => (error as { code?: number })?.code;

/**
 * One atomic batch of every transfer, using EIP-5792 `wallet_sendCalls`, so the buyer
 * confirms once and either every leg is paid or none is. Used only when the wallet says it
 * supports atomic batches on this chain; returns null (nothing submitted) when it does not,
 * and the caller falls back to one transfer at a time.
 */
export async function sendAtomicBatch(
  rpc: Rpc,
  intent: EvmIntent,
  legs: number[],
  account: string,
  onStage: (stage: string) => void,
  onSent: (index: number, hash: string) => void,
  batch?: BatchRecord,
): Promise<string[] | null> {
  const { Interface } = await import("ethers");
  const chainId = `0x${intent.chainId.toString(16)}`;
  // A batch was already requested from this browser: follow it, never send another.
  if (batch?.saved) {
    if (!batch.saved.id)
      throw new Error(
        "Your wallet may still be processing an earlier payment request. Do not pay again; it will be rechecked.",
      );
    return followAndForget(rpc, batch.saved.id, legs, onStage, onSent, batch);
  }
  let atomic: unknown;
  try {
    const capabilities = (await rpc.request({
      method: "wallet_getCapabilities",
      params: [account, [chainId]],
    })) as Record<string, { atomic?: { status?: string } }> | null;
    atomic = capabilities?.[chainId]?.atomic?.status;
  } catch {
    return null;
  }
  // "ready" would ask the buyer to upgrade their account first; use the plain path instead.
  if (atomic !== "supported") return null;
  const transfer = new Interface(["function transfer(address,uint256)"]);
  const calls = legs.map((index) => ({
    to: intent.tokenIdentifier,
    value: "0x0",
    data: transfer.encodeFunctionData("transfer", [
      intent.transfers[index].to,
      BigInt(intent.transfers[index].amountUnits),
    ]),
  }));
  onStage("Confirm the payment in your wallet");
  batch?.save({}); // before the request, so a lost answer is never paid twice
  let started: unknown;
  try {
    started = await rpc.request({
      method: "wallet_sendCalls",
      params: [
        {
          version: "2.0.0",
          chainId,
          from: account,
          atomicRequired: true,
          calls,
        },
      ],
    });
  } catch (error) {
    const code = codeOf(error) ?? 0;
    // Refused or not supported: the wallet sent nothing, so the marker can go.
    if (BATCH_UNSUPPORTED.includes(code) || code === 4001)
      batch?.save(undefined);
    if (BATCH_UNSUPPORTED.includes(code)) return null;
    throw error;
  }
  const id =
    typeof started === "string" ? started : (started as { id?: string })?.id;
  if (!id) throw new Error("Your wallet did not return a payment reference.");
  batch?.save({ id });
  return followAndForget(rpc, id, legs, onStage, onSent, batch);
}

/** Follows a batch; one the wallet reports as failed is forgotten, so a retry can pay afresh. */
async function followAndForget(
  rpc: Rpc,
  id: string,
  legs: number[],
  onStage: (stage: string) => void,
  onSent: (index: number, hash: string) => void,
  batch?: BatchRecord,
) {
  try {
    return await followBatch(rpc, id, legs, onStage, onSent);
  } catch (error) {
    // A final failure moved nothing as a batch; what (if anything) landed is read from the chain.
    if ((error as { batchFailed?: boolean }).batchFailed)
      batch?.save(undefined);
    throw error;
  }
}

export type BatchRecord = {
  saved?: { id?: string };
  save: (batch: { id?: string } | undefined) => void;
};

/** Polls a wallet batch until it settles or fails. */
async function followBatch(
  rpc: Rpc,
  id: string,
  legs: number[],
  onStage: (stage: string) => void,
  onSent: (index: number, hash: string) => void,
): Promise<string[]> {
  onStage("Waiting for your payment to confirm");
  const deadline = Date.now() + 180000;
  while (Date.now() < deadline) {
    const status = (await rpc.request({
      method: "wallet_getCallsStatus",
      params: [id],
    })) as {
      status?: number;
      receipts?: Array<{ transactionHash?: string }>;
    } | null;
    if (status?.status === 200) {
      const hashes = (status.receipts || [])
        .map((r) => r.transactionHash)
        .filter(Boolean) as string[];
      if (!hashes.length)
        throw new Error("Your wallet confirmed the payment without a receipt.");
      legs.forEach((index) => onSent(index, hashes[0]));
      return hashes;
    }
    if (typeof status?.status === "number" && status.status >= 400)
      throw Object.assign(
        new Error(
          "Your wallet could not complete the payment. Nothing was paid.",
        ),
        { batchFailed: true },
      );
    await sleep(2000);
  }
  throw new Error(
    "Your payment is still confirming. Do not pay again; it will be rechecked.",
  );
}

/**
 * Sends the intent's USDC transfers from the buyer's wallet, one per settlement leg,
 * in the order the server issued them. Plain ERC-20 transfers: no contract, no
 * allowance. `legs` lists the indexes still to pay; `sent` holds hashes this browser
 * already submitted, so a retry never pays a leg twice.
 */
export async function sendEvmTransfers(
  intent: EvmIntent,
  legs: number[],
  sent: Record<string, string>,
  onStage: (stage: string) => void,
  onSent: (index: number, hash: string) => void,
  batch?: BatchRecord,
) {
  const { BrowserProvider, Contract, parseUnits } = await import("ethers");
  const provider = new BrowserProvider(injected());
  const signer = await provider.getSigner();
  const account = await signer.getAddress();
  const total = intent.transfers.reduce(
    (sum, leg) => sum + BigInt(leg.amountUnits),
    0n,
  );
  if (
    (await provider.getNetwork()).chainId !== BigInt(intent.chainId) ||
    account.toLowerCase() !== intent.payer.toLowerCase() ||
    total !== BigInt(intent.amountUnits) ||
    total !== parseUnits(intent.breakdown.total.toFixed(6), 6)
  )
    throw new NothingSentError(
      "Wallet, network or payment terms changed. Reconnect the original account before continuing.",
    );
  if (Date.parse(intent.expiresAt) <= Date.now())
    throw new NothingSentError(
      "This payment intent has expired. Recheck it before starting another payment.",
    );
  // A batch already requested from this browser is followed, not paid again (and its USDC may
  // already have left the wallet, so the balance check below would be wrong for it).
  if (batch?.saved) {
    const followed = await sendAtomicBatch(
      injected(),
      intent,
      legs,
      account,
      onStage,
      onSent,
      batch,
    );
    if (followed) return followed;
  }
  // Checked again here (checkout also checks before asking for a quote), because the
  // wallet may have been spent from since.
  await checkEvmFunds(
    { chainId: intent.chainId, tokenIdentifier: intent.tokenIdentifier },
    account,
    legs.reduce(
      (sum, index) => sum + BigInt(intent.transfers[index].amountUnits),
      0n,
    ),
  );
  if (legs.length > 1) {
    const batched = await sendAtomicBatch(
      injected(),
      intent,
      legs,
      account,
      onStage,
      onSent,
      batch,
    );
    if (batched) return batched;
  }
  const token = new Contract(
    intent.tokenIdentifier,
    ["function transfer(address,uint256) returns (bool)"],
    signer,
  );
  const hashes: string[] = [];
  for (const [position, index] of legs.entries()) {
    const leg = intent.transfers[index];
    // Already submitted from this browser: wait for it instead of paying again. A transfer
    // that reverted moved no money, so that leg is paid again below.
    const earlier = sent[String(index)];
    if (earlier && (await provider.getTransaction(earlier))) {
      onStage(
        `Waiting for payment ${position + 1} of ${legs.length} to confirm`,
      );
      const receipt = await provider.waitForTransaction(earlier);
      if (receipt?.status !== 0) {
        hashes.push(earlier);
        continue;
      }
    }
    // Refuse an account or network switch between legs.
    const [accounts, chain] = await Promise.all([
      injected().request({ method: "eth_accounts" }),
      injected().request({ method: "eth_chainId" }),
    ]);
    if (
      !Array.isArray(accounts) ||
      accounts[0]?.toLowerCase() !== account.toLowerCase() ||
      Number(chain) !== intent.chainId
    )
      throw new Error("Wallet account or network changed during payment.");
    onStage(`Confirm payment ${position + 1} of ${legs.length} in your wallet`);
    const tx = await token.transfer(leg.to, BigInt(leg.amountUnits));
    onSent(index, tx.hash);
    onStage(`Waiting for payment ${position + 1} of ${legs.length} to confirm`);
    await tx.wait();
    hashes.push(tx.hash);
  }
  return hashes;
}
