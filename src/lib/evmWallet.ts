import type { EvmIntent } from "../api/multichainApi";
import { config } from "../config";
import i18n from "../i18n";
import { checkEvmFunds, injected, NothingSentError } from "./evmWalletProvider";
import type { InjectedProvider } from "./evmWalletProvider";
import {
  BATCH_UNSUPPORTED,
  codeOf,
  canExecuteAtomicBatch,
} from "./evmWalletBatchCapabilities";
export { canExecuteAtomicBatch } from "./evmWalletBatchCapabilities";

export {
  SUPPORTED_EVM_CHAIN_IDS,
  checkEvmFunds,
  connectEvmProvider,
  connectEvmWallet,
  discoverEvmWallets,
  evmAccountOnChain,
  NothingSentError,
  restoreEvmAccount,
  waitUntilWalletIdle,
} from "./evmWalletProvider";
export type { EvmWallet } from "./evmWalletProvider";
export { readEvmUsdcBalance } from "./evmWalletBalance";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
// How long to wait for one transfer to confirm, like followBatch's. Past it the payment is
// left to the recovery poll, which finishes it from the chain.
export const CONFIRM_DEADLINE_MS = 180000;
type Rpc = Pick<InjectedProvider, "request">;
const requiresAtomicContract = (intent: EvmIntent) =>
  intent.paymentMode === "arc-router" || intent.paymentMode === "arc-escrow";

/**
 * One atomic batch of every transfer, using EIP-5792 `wallet_sendCalls`, so the buyer
 * confirms once and either every leg is paid or none is. Used only when the wallet reports
 * atomic execution or can upgrade to it; the request still requires atomic execution.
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
      throw new Error(i18n.t("ui.evmWallet.yourWalletMayStillBe"));
    return followAndForget(rpc, batch.saved.id, legs, onStage, onSent, batch);
  }
  let atomicSupported = false;
  try {
    atomicSupported = await canExecuteAtomicBatch(rpc, account, intent.chainId);
  } catch (error) {
    if (requiresAtomicContract(intent)) throw error;
    return null;
  }
  // `atomicRequired` lets a "ready" wallet request approval to upgrade before submitting.
  if (!atomicSupported) {
    if (requiresAtomicContract(intent))
      throw new NothingSentError(i18n.t("ui.evmWallet.arcNeedsAtomicWallet"));
    return null;
  }
  let calls: Array<{ to: string; value: string; data: string }>;
  if (requiresAtomicContract(intent)) {
    const callData =
      intent.paymentMode === "arc-escrow"
        ? intent.escrowCallData
        : intent.routerCallData;
    if (!intent.paymentContract || !callData)
      throw new NothingSentError(
        i18n.t("ui.evmWallet.walletNetworkOrPaymentTerms"),
      );
    if (intent.paymentMode === "arc-escrow") {
      const { validateArcEscrowQuote } = await import("./arcEscrowQuote");
      validateArcEscrowQuote(intent, {
        contract: config.arcEscrowContract,
        authorizer: config.arcEscrowQuoteAuthorizer,
        payer: account,
      });
    } else {
      const { validateArcQuote } = await import("./arcQuote");
      validateArcQuote(intent, {
        routerAddress: config.arcPaymentContract,
        authorizerAddress: config.arcQuoteAuthorizer,
        payer: account,
      });
    }
    const erc20 = new Interface([
      "function approve(address,uint256) returns (bool)",
    ]);
    calls = [
      {
        to: intent.tokenIdentifier,
        value: "0x0",
        data: erc20.encodeFunctionData("approve", [
          intent.paymentContract,
          BigInt(intent.amountUnits),
        ]),
      },
      { to: intent.paymentContract, value: "0x0", data: callData },
    ];
  } else {
    const transfer = new Interface(["function transfer(address,uint256)"]);
    calls = legs.map((index) => ({
      to: intent.tokenIdentifier,
      value: "0x0",
      data: transfer.encodeFunctionData("transfer", [
        intent.transfers[index].to,
        BigInt(intent.transfers[index].amountUnits),
      ]),
    }));
  }
  onStage(i18n.t("ui.evmWallet.confirmThePaymentInYour"));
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
    if (BATCH_UNSUPPORTED.includes(code)) {
      if (requiresAtomicContract(intent))
        throw new NothingSentError(i18n.t("ui.evmWallet.arcNeedsAtomicWallet"));
      return null;
    }
    throw error;
  }
  const id =
    typeof started === "string" ? started : (started as { id?: string })?.id;
  if (!id) throw new Error(i18n.t("ui.evmWallet.yourWalletDidNotReturn"));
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

/**
 * Waits for a submitted transfer, but not forever: a dropped or stalled transaction would
 * otherwise leave checkout busy for good. On the deadline it throws the same "still
 * confirming" error as a slow batch, so the caller stops waiting and the recovery poll
 * resolves the payment.
 */
export async function withConfirmDeadline<T>(
  pending: Promise<T>,
  ms = CONFIRM_DEADLINE_MS,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () =>
        reject(new Error(i18n.t("ui.evmWallet.yourPaymentIsStillConfirming"))),
      ms,
    );
  });
  try {
    return await Promise.race([pending, deadline]);
  } finally {
    clearTimeout(timer);
  }
}

/** Polls a wallet batch until it settles or fails. */
async function followBatch(
  rpc: Rpc,
  id: string,
  legs: number[],
  onStage: (stage: string) => void,
  onSent: (index: number, hash: string) => void,
): Promise<string[]> {
  onStage(i18n.t("ui.evmWallet.waitingForYourPaymentTo"));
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
        throw new Error(i18n.t("ui.evmWallet.yourWalletConfirmedThePayment"));
      legs.forEach((index) => onSent(index, hashes[0]));
      return hashes;
    }
    if (typeof status?.status === "number" && status.status >= 400)
      throw Object.assign(
        new Error(i18n.t("ui.evmWallet.yourWalletCouldNotComplete")),
        { batchFailed: true },
      );
    await sleep(2000);
  }
  throw new Error(i18n.t("ui.evmWallet.yourPaymentIsStillConfirming"));
}

const waitingStage = (position: number, count: number) =>
  i18n.t("ui.evmWallet.waitingForPaymentOfTo", {
    position: position + 1,
    count,
  });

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
  rpc: Rpc = injected(),
  beforeSend?: () => void,
) {
  if (
    intent.paymentMode &&
    !["arc-router", "arc-escrow", "erc20-transfers"].includes(
      intent.paymentMode,
    )
  )
    throw new NothingSentError(
      i18n.t("ui.evmWallet.walletNetworkOrPaymentTerms"),
    );
  if (intent.chainId === 5042002 && !requiresAtomicContract(intent))
    throw new NothingSentError(
      i18n.t("ui.evmWallet.walletNetworkOrPaymentTerms"),
    );
  const { BrowserProvider, Contract, parseUnits } = await import("ethers");
  const provider = new BrowserProvider(rpc);
  const signer = await provider.getSigner(intent.payer);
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
      i18n.t("ui.evmWallet.walletNetworkOrPaymentTerms"),
    );
  if (Date.parse(intent.expiresAt) <= Date.now())
    throw new NothingSentError(
      i18n.t("ui.evmWallet.thisPaymentIntentHasExpired"),
    );
  // A batch already requested from this browser is followed, not paid again (and its USDC may
  // already have left the wallet, so the balance check below would be wrong for it).
  if (batch?.saved) {
    const followed = await sendAtomicBatch(
      rpc,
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
    requiresAtomicContract(intent)
      ? total
      : legs.reduce(
          (sum, index) => sum + BigInt(intent.transfers[index].amountUnits),
          0n,
        ),
    rpc,
  );
  if (requiresAtomicContract(intent)) {
    if (legs.length !== intent.transfers.length)
      throw new NothingSentError(
        i18n.t("ui.evmWallet.walletNetworkOrPaymentTerms"),
      );
    const batched = await sendAtomicBatch(
      rpc,
      intent,
      legs,
      account,
      onStage,
      onSent,
      batch,
    );
    if (batched) return batched;
    throw new NothingSentError(i18n.t("ui.evmWallet.arcNeedsAtomicWallet"));
  }
  if (legs.length > 1) {
    const batched = await sendAtomicBatch(
      rpc,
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
      onStage(waitingStage(position, legs.length));
      const receipt = await withConfirmDeadline(
        provider.waitForTransaction(earlier),
      );
      if (receipt?.status !== 0) {
        hashes.push(earlier);
        continue;
      }
    }
    // Refuse an account or network switch between legs.
    const [accounts, chain] = await Promise.all([
      rpc.request({ method: "eth_accounts" }),
      rpc.request({ method: "eth_chainId" }),
    ]);
    if (
      !Array.isArray(accounts) ||
      accounts[0]?.toLowerCase() !== account.toLowerCase() ||
      Number(chain) !== intent.chainId
    )
      throw new Error(i18n.t("ui.evmWallet.walletAccountOrNetworkChanged"));
    onStage(
      i18n.t("ui.evmWallet.confirmPaymentOfInYour", {
        position: position + 1,
        count: legs.length,
      }),
    );
    beforeSend?.();
    const tx = await token.transfer(leg.to, BigInt(leg.amountUnits));
    onSent(index, tx.hash);
    onStage(waitingStage(position, legs.length));
    await withConfirmDeadline(tx.wait());
    hashes.push(tx.hash);
  }
  return hashes;
}
