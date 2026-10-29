import { Buffer } from "buffer";
import i18n from "../i18n";
import bs58 from "bs58";
import { asPaymentError } from "./paymentTypes";
import type { Connection, Transaction } from "@solana/web3.js";
import type { PaymentError } from "./paymentTypes";

type LatestBlockhash = Awaited<ReturnType<Connection["getLatestBlockhash"]>>;
type SigningWallet = {
  signTransaction: (transaction: Transaction) => Promise<Transaction>;
};
type ConfirmationResult =
  { confirmed: true } | { confirmed: false; confirmationError: unknown };
type SignatureCallbacks = {
  onSignature?: (
    signature: string,
    latestBlockhash: LatestBlockhash,
  ) => void | Promise<void>;
  onRejected?: () => void;
  onRetry?: () => void;
};

const MAX_BLOCKHASH_RETRIES = 2;
const STATUS_POLL_ATTEMPTS = 3;
const STATUS_POLL_DELAY_MS = 800;
const RPC_CONFIRMATION_TIMEOUT_MS = 8000;

/** @typedef {import("./paymentTypes").PaymentError} PaymentError */
/** @typedef {import("@solana/web3.js").Connection} Connection */
/** @typedef {Awaited<ReturnType<Connection["getLatestBlockhash"]>>} LatestBlockhash */
/** @typedef {{ signTransaction: (transaction: import("@solana/web3.js").Transaction) => Promise<import("@solana/web3.js").Transaction> }} SigningWallet */
/** @typedef {{ confirmed: true } | { confirmed: false, confirmationError: unknown }} ConfirmationResult */

/** @param {number} ms */
const delay = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/** @param {unknown} error */
function isBlockhashExpiredError(error: unknown): boolean {
  return /blockhash not found|block height exceeded/i.test(
    asPaymentError(error).message || "",
  );
}

/** @param {unknown} error @returns {never} */
function throwOnChainFailure(error: unknown): never {
  const failure = new Error(
    i18n.t("ui.signSendConfirm.theSolanaTransactionFailedOn"),
  ) as PaymentError;
  failure.code = "SOLANA_TRANSACTION_FAILED";
  failure.cause = error;
  throw failure;
}

/**
 * @param {Connection} connection
 * @param {string} signature
 * @returns {Promise<ConfirmationResult>}
 */
async function confirmSentSignature(
  connection: Connection,
  signature: string,
): Promise<ConfirmationResult> {
  const deadline = Date.now() + RPC_CONFIRMATION_TIMEOUT_MS;
  let confirmationError: unknown = Object.assign(
    new Error(i18n.t("ui.signSendConfirm.solanaRpcConfirmationTimedOut")),
    { code: "RPC_CONFIRMATION_TIMEOUT" },
  );

  // Use HTTP status polling here instead of confirmTransaction, which opens
  // a signatureSubscribe WebSocket that can fail independently of the RPC.
  for (let attempt = 0; attempt < STATUS_POLL_ATTEMPTS; attempt += 1) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;

    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    try {
      const response = await Promise.race([
        connection.getSignatureStatuses([signature], {
          searchTransactionHistory: true,
        }),
        new Promise<never>((_, reject) => {
          timeoutId = setTimeout(() => {
            reject(
              Object.assign(
                new Error(
                  i18n.t("ui.signSendConfirm.solanaRpcConfirmationTimedOut"),
                ),
                { code: "RPC_CONFIRMATION_TIMEOUT" },
              ),
            );
          }, remaining);
        }),
      ]).finally(() => clearTimeout(timeoutId));
      const status = response?.value?.[0];
      if (status?.err) throwOnChainFailure(status.err);
      if (
        status?.confirmationStatus === "confirmed" ||
        status?.confirmationStatus === "finalized"
      ) {
        return { confirmed: true };
      }
    } catch (statusError) {
      if (asPaymentError(statusError).code === "SOLANA_TRANSACTION_FAILED")
        throw statusError;
      confirmationError = statusError;
    }

    if (attempt + 1 < STATUS_POLL_ATTEMPTS) {
      const wait = deadline - Date.now();
      if (wait > 0) await delay(Math.min(STATUS_POLL_DELAY_MS, wait));
    }
  }

  return { confirmed: false, confirmationError };
}

/**
 * Sign and send a buyer-paid transaction. Refresh expired blockhashes before
 * approval; after broadcast, return ambiguous confirmations for server checks.
 * @param {Connection} connection
 * @param {SigningWallet} provider
 * @param {string} serializedTransaction base64, from build-payment-transaction
 * @param {{ onSignature?: (signature: string, latestBlockhash: LatestBlockhash) => void|Promise<void>, onRejected?: () => void, onRetry?: () => void }} [callbacks]
 * @returns {Promise<{ signature: string } & ConfirmationResult>}
 */
export async function signSendConfirm(
  connection: Connection,
  provider: SigningWallet,
  serializedTransaction: string,
  { onSignature, onRejected, onRetry }: SignatureCallbacks = {},
) {
  // Loaded on first signature, not with the page (see lib/solanaConnection.js).
  const { Transaction, SendTransactionError } = await import("@solana/web3.js");
  for (let attempt = 0; ; attempt += 1) {
    const transaction = Transaction.from(
      Buffer.from(serializedTransaction, "base64"),
    );
    // The builder can use a different RPC node. Fetch from the broadcaster
    // just before wallet approval so preflight sees the same recent blockhash.
    const latestBlockhash = await connection.getLatestBlockhash("confirmed");
    transaction.recentBlockhash = latestBlockhash.blockhash;

    let signedTransaction: Transaction;
    try {
      signedTransaction = await provider.signTransaction(transaction);
    } catch (caught) {
      const error = asPaymentError(caught);
      const retryableBeforeSend =
        isBlockhashExpiredError(error) ||
        /failed to simulate|simulation failed/i.test(error.message);
      if (retryableBeforeSend && attempt < MAX_BLOCKHASH_RETRIES) {
        onRetry?.();
        continue;
      }
      if (retryableBeforeSend) error.paymentStage = "blockhash";
      else if (error.code !== 4001) error.paymentStage = "sign";
      throw error;
    }

    // Serialization validates the signatures before any recovery record is saved.
    const raw = signedTransaction.serialize();
    if (!signedTransaction.signature)
      throw new Error(
        i18n.t("ui.signSendConfirm.theWalletReturnedNoTransaction"),
      );
    const signature = bs58.encode(signedTransaction.signature);
    // Persist the attempt server-side before broadcast. If that request fails,
    // nothing is sent, so a payment cannot land outside an unregistered lease.
    await onSignature?.(signature, latestBlockhash);
    try {
      const rpcSignature = await connection.sendRawTransaction(
        raw,
        // Let the RPC rebroadcast until this blockhash expires. Three retries
        // can return a signature for a transaction that never reaches a leader.
        { skipPreflight: false, preflightCommitment: "confirmed" },
      );
      // Never reconcile an identifier other than the signed transaction's own.
      if (rpcSignature !== signature) {
        return {
          signature,
          confirmed: false,
          confirmationError: new Error(
            i18n.t("ui.signSendConfirm.rpcReturnedAnUnexpectedTransaction"),
          ),
        };
      }
    } catch (caught) {
      const error = asPaymentError(caught);
      // web3.js throws SendTransactionError for any JSON-RPC error answer:
      // the node replied and refused the transaction (preflight failure,
      // unhealthy or behind), so nothing was broadcast. Its `name` is plain
      // "Error", so match the class. A transport failure is a plain Error.
      // Tested on `caught`, not `error`, so TypeScript doesn't narrow the
      // variable that gets `paymentStage` below.
      const rejected =
        caught instanceof SendTransactionError ||
        isBlockhashExpiredError(error) ||
        /insufficient funds/i.test(error.message);
      if (!rejected) {
        // A transport error cannot prove whether the RPC accepted the bytes.
        // The embedded signature remains protected and is verified server-side.
        return { signature, confirmed: false, confirmationError: error };
      }
      onRejected?.();
      if (isBlockhashExpiredError(error) && attempt < MAX_BLOCKHASH_RETRIES) {
        onRetry?.();
        continue;
      }
      if (isBlockhashExpiredError(error)) error.paymentStage = "blockhash";
      throw error;
    }

    const result = await confirmSentSignature(connection, signature);
    return { signature, ...result };
  }
}
