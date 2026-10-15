import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import type { AxiosError } from "axios";
import { createSolanaConnection } from "../../lib/solanaConnection";
import { isIntentUnpaid } from "../../lib/intentUnpaid";
import { clearPendingPayment } from "../../lib/pendingPayment";
import { makePaymentsRequest } from "../../makePaymentsRequest";
import { getPaymentErrorMessage } from "../../lib/paymentError";
import {
  asPaymentError,
  toBuiltPaymentTransaction,
} from "../../lib/paymentTypes";
import { showToast } from "../../lib/toastStore";
import { requestWalletBalanceRefresh } from "../../lib/walletBalanceEvents";
import {
  connectPaymentWallet,
  walletConnectionFailureMessage,
} from "./walletConnection";
import { walletPaymentFailureMessage } from "./walletPaymentErrors";
import type { BuiltPaymentTransaction } from "../../lib/paymentTypes";
import { executeSolanaIntentPayment } from "./executeSolanaIntentPayment";

type IntentPaymentInput = {
  intentId: string;
  walletAddress: string | null;
  paymentMethod?: "USDC" | "HBX";
};
type Dependencies = {
  owner?: string;
  checkBeforePaying: () => Promise<boolean>;
  builtTransactionRef: MutableRefObject<BuiltPaymentTransaction | null>;
  builtForRef: MutableRefObject<string | null>;
  submissionRef: MutableRefObject<boolean>;
  setLoading: Dispatch<SetStateAction<boolean>>;
  setError: Dispatch<SetStateAction<string | null>>;
  setStaleIntent: Dispatch<SetStateAction<string | null>>;
};

export function createIntentPaymentAction(dependencies: Dependencies) {
  const {
    owner,
    checkBeforePaying,
    builtTransactionRef,
    builtForRef,
    submissionRef,
    setLoading,
    setError,
    setStaleIntent,
  } = dependencies;

  return async ({
    intentId,
    walletAddress,
    paymentMethod = "USDC",
  }: IntentPaymentInput): Promise<
    { success: true; signature: string } | false
  > => {
    setError(null);
    if (!(await checkBeforePaying())) return false;
    if (!intentId || !walletAddress) {
      setError("Please connect your wallet first.");
      return false;
    }

    if (submissionRef.current) return false;
    submissionRef.current = true;
    setLoading(true);
    let confirmationUnknown = false;
    let buildRefused = false;
    let registrationRefused = false;
    const provider = await getIntentWallet(walletAddress, setError);
    if (!provider) {
      setLoading(false);
      submissionRef.current = false;
      return false;
    }

    try {
      let built = builtTransactionRef.current;
      const builtFor = `${intentId}|${walletAddress}|${paymentMethod}`;
      if (
        !built ||
        built.intentId !== intentId ||
        builtForRef.current !== builtFor
      ) {
        let buildRes;
        try {
          buildRes = await makePaymentsRequest.post(
            "/webthree/build-payment-transaction",
            { intentId, walletAddress, paymentMethod, feeMode: "buyer" },
          );
        } catch (buildError) {
          buildRefused = asPaymentError(buildError).response?.status === 400;
          throw buildError;
        }
        built = toBuiltPaymentTransaction(intentId, buildRes.data);
        builtTransactionRef.current = built;
        builtForRef.current = builtFor;
      }
      const { confirmation, verification } = await executeSolanaIntentPayment({
        connection: await createSolanaConnection(),
        provider,
        transaction: built.transaction,
        intentId,
        walletAddress,
        paymentMethod,
        flow: "intent",
        owner,
        onRegistrationRefused: (refused) => {
          registrationRefused = refused;
        },
        onSigned: ({ confirmed }) => {
          confirmationUnknown = !confirmed;
          builtTransactionRef.current = null;
        },
        onRetry: () => {
          showToast("That approval took a little long. Retrying…", "info");
        },
      });
      const { signature } = confirmation;
      if (!verification.data.success) {
        setError(
          confirmationUnknown
            ? "Your payment may have been sent and is still being checked. Please do not pay again yet."
            : verification.data.message ||
                "Payment could not be verified. Please try again.",
        );
        return false;
      }
      clearPendingPayment("intent", owner);
      requestWalletBalanceRefresh();
      return { success: true, signature };
    } catch (caught) {
      const error = asPaymentError(caught);
      console.error("Application fee payment error:", {
        status: error.response?.status,
        code: error.code,
      });
      if (
        (buildRefused || registrationRefused) &&
        (await isIntentUnpaid(intentId))
      ) {
        builtTransactionRef.current = null;
        setStaleIntent(intentId);
        setError(
          "That payment attempt can't be continued. Press Pay again to start a fresh one.",
        );
      } else if (confirmationUnknown) {
        setError(
          "Your payment may have been sent and is still being checked. Please do not pay again yet.",
        );
      } else {
        const walletFailure = walletPaymentFailureMessage(error);
        if (error.code === "SOLANA_TRANSACTION_FAILED") {
          clearPendingPayment("intent", owner);
        }
        setError(
          walletFailure ||
            getPaymentErrorMessage(error as unknown as AxiosError),
        );
      }
      return false;
    } finally {
      setLoading(false);
      submissionRef.current = false;
    }
  };
}

async function getIntentWallet(
  walletAddress: string,
  setError: Dispatch<SetStateAction<string | null>>,
) {
  try {
    const provider = await connectPaymentWallet(walletAddress);
    if (!provider) setError("Please connect your wallet first.");
    return provider;
  } catch (caught) {
    setError(walletConnectionFailureMessage(caught));
    return null;
  }
}
