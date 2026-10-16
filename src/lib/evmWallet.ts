import type { EvmIntent } from "../api/multichainApi";
import { checkEvmFunds, injected, NothingSentError } from "./evmWalletProvider";
import type { InjectedProvider } from "./evmWalletProvider";

export {
  SUPPORTED_EVM_CHAIN_IDS,
  checkEvmFunds,
  connectEvmWallet,
  discoverEvmWallets,
  NothingSentError,
  restoreEvmAccount,
  waitUntilWalletIdle,
} from "./evmWalletProvider";
export type { EvmWallet } from "./evmWalletProvider";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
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
