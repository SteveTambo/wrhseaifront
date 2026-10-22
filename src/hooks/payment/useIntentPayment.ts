import { useRef, useState } from "react";
import i18n from "../../i18n";
import { savePaidPublicationFee } from "../../lib/paidPublicationFee";
import usePendingPaymentRecovery from "../usePendingPaymentRecovery";
import type { BuiltPaymentTransaction } from "../../lib/paymentTypes";
import { createIntentPaymentAction } from "./intentPaymentAction";
type RecoveredPayment = { intentId: string; txSignature: string };

/**
 * Pays an existing payment intent (the store publication fee).
 * payIntent resolves `{ success: true, signature }`, or false with `error` set.
 *
 * `owner` (see publicationFeeOwner) keeps one account's saved attempt from
 * being resolved or shown to another account in the same tab.
 *
 * @param {{ owner?: string }} [options]
 */
export default function useIntentPayment({ owner }: { owner?: string } = {}) {
  const builtTransactionRef = useRef<BuiltPaymentTransaction | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set when a payment that was sent earlier is found completed on a later
  // check (a reload, or a verification response that was lost). The caller
  // finishes what it paid for; this hook has no way to.
  const [recovered, setRecovered] = useState<RecoveredPayment | null>(null);
  // An intent the payment service refused to build again because its first
  // build response never reached us, while it is still unpaid. Paying it is
  // no longer possible, so the caller should ask for a fresh one.
  const [staleIntent, setStaleIntent] = useState<string | null>(null);
  // The wallet and currency the cached build was made for. A build is bound
  // to both by the payment service, so one made for another pair is useless.
  const builtForRef = useRef<string | null>(null);
  const submissionRef = useRef(false);

  const checkBeforePaying = usePendingPaymentRecovery({
    flow: "intent",
    owner,
    submissionRef,
    completedMessage: i18n.t(
      "ui.useIntentPayment.yourPreviousPaymentCompleted",
    ),
    onCompleted: (payment) => {
      builtTransactionRef.current = null;
      if (payment?.intentId && payment?.signature) {
        const fee = {
          intentId: payment.intentId,
          txSignature: payment.signature,
        };
        // Saved here rather than by the caller: this still runs when the page
        // that started the check has gone, and the pending record is already
        // cleared by then.
        savePaidPublicationFee(fee, owner);
        setRecovered(fee);
      }
    },
    onDiscard: () => {
      builtTransactionRef.current = null;
    },
    setError,
  });

  const payIntent = createIntentPaymentAction({
    owner,
    checkBeforePaying,
    builtTransactionRef,
    builtForRef,
    submissionRef,
    setLoading,
    setError,
    setStaleIntent,
  });

  return {
    loading,
    error,
    payIntent,
    recovered,
    staleIntent,
    checkBeforePaying,
  };
}
