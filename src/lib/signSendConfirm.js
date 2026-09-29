// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { Buffer } from "buffer";
import { Transaction } from "@solana/web3.js";

const MAX_BLOCKHASH_RETRIES = 2;
const STATUS_POLL_ATTEMPTS = 3;

function isBlockhashExpiredError(error) {
  return /blockhash not found|block height exceeded|failed to simulate|simulation failed/i.test(
    error?.message || "",
  );
}

function throwOnChainFailure(error) {
  const failure = new Error("The Solana transaction failed on chain.");
  failure.code = "SOLANA_TRANSACTION_FAILED";
  failure.cause = error;
  throw failure;
}

async function confirmSentSignature(connection, signature, latestBlockhash) {
  try {
    const confirmation = await connection.confirmTransaction(
      { signature, ...latestBlockhash },
      "confirmed",
    );
    if (!confirmation?.value) {
      throw new Error("The RPC returned no confirmation status.");
    }
    if (confirmation?.value?.err) throwOnChainFailure(confirmation.value.err);
    return { confirmed: true };
  } catch (error) {
    if (error?.code === "SOLANA_TRANSACTION_FAILED") throw error;

    // A timeout from confirmTransaction is ambiguous: the RPC may have lost
    // the response after the transaction landed. Inspect the signature before
    // deciding whether the caller may show a failure or offer another payment.
    for (let attempt = 0; attempt < STATUS_POLL_ATTEMPTS; attempt += 1) {
      try {
        const response = await connection.getSignatureStatuses([signature], {
          searchTransactionHistory: true,
        });
        const status = response?.value?.[0];
        if (status?.err) throwOnChainFailure(status.err);
        if (
          status?.confirmationStatus === "confirmed" ||
          status?.confirmationStatus === "finalized"
        ) {
          return { confirmed: true };
        }
      } catch (statusError) {
        if (statusError?.code === "SOLANA_TRANSACTION_FAILED")
          throw statusError;
        // Keep checking; status RPC errors do not establish either outcome.
      }
    }
    return { confirmed: false, confirmationError: error };
  }
}

/**
 * Sign and send an unsigned buyer-paid transaction, refreshing its blockhash
 * before every wallet approval. Once broadcast, never resend on an ambiguous
 * confirmation result; return the signature so the caller can ask the payment
 * service to verify it.
 */
export async function signSendConfirm(
  connection,
  provider,
  serializedTransaction,
  { onSignature, onRetry, initialBlockhash } = {},
) {
  for (let attempt = 0; ; attempt += 1) {
    const transaction = Transaction.from(
      Buffer.from(serializedTransaction, "base64"),
    );
    // The transaction builder just fetched this blockhash. Reuse it for the
    // first approval instead of spending another RPC round trip; later retry
    // attempts still fetch a fresh hash, and expiry errors refresh as before.
    const latestBlockhash =
      attempt === 0 && initialBlockhash
        ? initialBlockhash
        : await connection.getLatestBlockhash("confirmed");
    transaction.recentBlockhash = latestBlockhash.blockhash;

    let signedTransaction;
    try {
      signedTransaction = await provider.signTransaction(transaction);
    } catch (error) {
      if (isBlockhashExpiredError(error) && attempt < MAX_BLOCKHASH_RETRIES) {
        onRetry?.();
        continue;
      }
      if (isBlockhashExpiredError(error)) error.paymentStage = "blockhash";
      else if (error.code !== 4001) error.paymentStage = "sign";
      throw error;
    }

    let signature;
    try {
      signature = await connection.sendRawTransaction(
        signedTransaction.serialize(),
        { skipPreflight: false, maxRetries: 3 },
      );
    } catch (error) {
      if (isBlockhashExpiredError(error) && attempt < MAX_BLOCKHASH_RETRIES) {
        onRetry?.();
        continue;
      }
      if (isBlockhashExpiredError(error)) error.paymentStage = "blockhash";
      throw error;
    }

    onSignature?.(signature);
    const result = await confirmSentSignature(
      connection,
      signature,
      latestBlockhash,
    );
    return { signature, ...result };
  }
}
