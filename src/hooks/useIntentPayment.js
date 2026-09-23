import { useRef, useState } from "react";
import { Connection, Transaction } from "@solana/web3.js";
import { makePaymentsRequest } from "../makePaymentsRequest";
import { getPaymentErrorMessage } from "../lib/paymentError";
import { showToast } from "../lib/toastStore";
import { requestWalletBalanceRefresh } from "../lib/walletBalanceEvents";
import {
  getSolanaClusterConfig,
  getSolanaWsEndpoint,
} from "../lib/solanaCluster";
import {
  clearStoredWallet,
  ensureConnected,
  getStoredWalletId,
} from "../walletProviders";

const MAX_BLOCKHASH_RETRIES = 2;
const solanaRpc = getSolanaClusterConfig().rpc;
const solanaConnection = new Connection(solanaRpc, {
  commitment: "confirmed",
  wsEndpoint: getSolanaWsEndpoint(solanaRpc),
});

function isBlockhashExpiredError(error) {
  return /blockhash not found|block height exceeded/i.test(
    error?.message || "",
  );
}

export default function useIntentPayment() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const submissionRef = useRef(false);

  const payIntent = async ({
    intentId,
    walletAddress,
    paymentMethod = "USDC",
  }) => {
    setError(null);
    if (!intentId || !walletAddress) {
      setError("Please connect your wallet first.");
      return false;
    }

    const walletId = getStoredWalletId();
    if (!walletId) {
      setError("Please connect your wallet first.");
      return false;
    }

    if (submissionRef.current) return false;
    submissionRef.current = true;

    setLoading(true);
    let provider;
    try {
      provider = await ensureConnected(walletId, walletAddress);
    } catch (error) {
      if (
        error.message === "wallet_account_mismatch" ||
        error.message === "wallet_not_installed"
      ) {
        clearStoredWallet();
      }
      setError(
        error.message === "wallet_account_mismatch"
          ? "Your wallet's active account has changed. Please reconnect and try again."
          : "Please connect your wallet first.",
      );
      setLoading(false);
      submissionRef.current = false;
      return false;
    }

    try {
      const buildRes = await makePaymentsRequest.post(
        "/webthree/build-payment-transaction",
        {
          intentId,
          walletAddress,
          paymentMethod,
          feeMode: "buyer",
        },
      );
      const { transaction: serializedTransaction } = buildRes.data;
      let signature;

      for (let attempt = 0; ; attempt++) {
        const transaction = Transaction.from(
          Buffer.from(serializedTransaction, "base64"),
        );
        if (attempt > 0) {
          const { blockhash } =
            await solanaConnection.getLatestBlockhash("confirmed");
          transaction.recentBlockhash = blockhash;
        }

        let signedTransaction;
        try {
          signedTransaction = await provider.signTransaction(transaction);
        } catch (signError) {
          setError(
            signError.code === 4001
              ? "Transaction cancelled."
              : "Could not sign the transaction. Please try again.",
          );
          return false;
        }

        try {
          signature = await solanaConnection.sendRawTransaction(
            signedTransaction.serialize(),
            {
              skipPreflight: false,
              maxRetries: 3,
            },
          );
          await solanaConnection.confirmTransaction(signature, "confirmed");
          break;
        } catch (sendError) {
          if (
            isBlockhashExpiredError(sendError) &&
            attempt < MAX_BLOCKHASH_RETRIES
          ) {
            showToast("That approval took a little long. Retrying…", "info");
            continue;
          }
          throw sendError;
        }
      }

      const verifyRes = await makePaymentsRequest.post(
        "/webthree/verify-payment",
        {
          intentId,
          signature,
          walletAddress,
          paymentMethod,
        },
      );
      if (!verifyRes.data?.success) {
        setError(
          verifyRes.data?.message ||
            "Payment could not be verified. Please try again.",
        );
        return false;
      }
      requestWalletBalanceRefresh();
      return { success: true, signature };
    } catch (error) {
      console.error("Application fee payment error:", error);
      setError(getPaymentErrorMessage(error));
      return false;
    } finally {
      setLoading(false);
      submissionRef.current = false;
    }
  };

  return { loading, error, payIntent };
}
