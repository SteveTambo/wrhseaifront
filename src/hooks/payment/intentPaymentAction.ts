import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import i18n from "../../i18n";
import type { AxiosError } from "axios";
import { createSolanaConnection } from "../../lib/solanaConnection";
import { isIntentUnpaid } from "../../lib/intentUnpaid";
import { clearPendingPayment } from "../../lib/pendingPayment";
import { buildPaymentTransaction } from "../../lib/checkout/buildPaymentTransaction";
import { getPaymentErrorMessage } from "../../lib/paymentError";
import { asPaymentError } from "../../lib/paymentTypes";
import { showToast } from "../../lib/toastStore";
import { requestWalletBalanceRefresh } from "../../lib/walletBalanceEvents";
import {
  connectPaymentWallet,
  walletConnectionFailureMessage,
} from "./walletConnection";
import {
  isIntentBuildRefusal,
  walletPaymentFailureMessage,
} from "./walletPaymentErrors";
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
      setError(i18n.t("ui.intentPaymentAction.pleaseConnectYourWalletFirst"));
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
        try {
          built = await buildPaymentTransaction({
            intentId,
            walletAddress,
            paymentMethod,
          });
        } catch (buildError) {
          // A wallet short of funds is not a dead attempt: keep the intent.
          buildRefused = isIntentBuildRefusal(asPaymentError(buildError));
          throw buildError;
        }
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
          showToast(
            i18n.t("ui.intentPaymentAction.thatApprovalTookALittle"),
            "info",
          );
        },
      });
      const { signature } = confirmation;
      if (!verification.data.success) {
        setError(
          confirmationUnknown
            ? i18n.t("ui.intentPaymentAction.yourPaymentMayHaveBeen")
            : verification.data.message ||
                i18n.t("ui.intentPaymentAction.paymentCouldNotBeVerified"),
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
        setError(i18n.t("ui.intentPaymentAction.thatPaymentAttemptCanT"));
      } else if (confirmationUnknown) {
        setError(i18n.t("ui.intentPaymentAction.yourPaymentMayHaveBeen"));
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
    if (!provider)
      setError(i18n.t("ui.intentPaymentAction.pleaseConnectYourWalletFirst"));
    return provider;
  } catch (caught) {
    setError(walletConnectionFailureMessage(caught));
    return null;
  }
}
