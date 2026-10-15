import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import type { AxiosError } from "axios";
import { createPaymentIntent } from "../../createPaymentIntent";
import { getPaymentErrorMessage } from "../../lib/paymentError";
import {
  asPaymentError,
  toBuiltPaymentTransaction,
  type BuiltPaymentTransaction,
} from "../../lib/paymentTypes";

export type DonationIntentInput = {
  amount: number;
  customer: Record<string, string | undefined>;
  detectedCountry: string | undefined;
};
type Dependencies = {
  store: { id: string | number; name: string };
  amount: number;
  customer: Record<string, string | undefined>;
  detectedCountry: string | undefined;
  intentId: string | null;
  setIntentId: Dispatch<SetStateAction<string | null>>;
  idempotencyKeyRef: MutableRefObject<string | null>;
  checkoutTokenRef: MutableRefObject<string | null>;
  intentFingerprintRef: MutableRefObject<string | null>;
  builtTransactionRef: MutableRefObject<BuiltPaymentTransaction | null>;
  showError: (message: string) => void;
};

export async function ensureDonationPaymentIntent(
  dependencies: Dependencies,
  walletAddress: string | undefined,
  input: DonationIntentInput = {
    amount: dependencies.amount,
    customer: dependencies.customer,
    detectedCountry: dependencies.detectedCountry,
  },
): Promise<string | null> {
  const {
    store,
    intentId,
    setIntentId,
    idempotencyKeyRef,
    checkoutTokenRef,
    intentFingerprintRef,
    builtTransactionRef,
    showError,
  } = dependencies;
  try {
    let currentIntentId = intentId;
    const fingerprint = JSON.stringify({
      storeId: store.id,
      amount: input.amount,
      customer: input.customer,
      detectedCountry: input.detectedCountry,
      walletAddress,
    });
    if (currentIntentId && intentFingerprintRef.current !== fingerprint) {
      currentIntentId = null;
      setIntentId(null);
      checkoutTokenRef.current = null;
      idempotencyKeyRef.current = null;
      builtTransactionRef.current = null;
    }
    if (!currentIntentId) {
      if (!idempotencyKeyRef.current) {
        idempotencyKeyRef.current = crypto.randomUUID();
      }
      const intent = await createPaymentIntent({
        customer: { ...input.customer, country: input.detectedCountry },
        lineItems: [
          {
            type: "donation",
            storeId: store.id,
            title: `Donation to ${store.name}`,
            unitPriceUsdc: input.amount,
            quantity: 1,
          },
        ],
        walletAddress,
        idempotencyKey: idempotencyKeyRef.current,
      });
      currentIntentId = intent.intentId;
      if (!intent.checkoutToken) {
        throw new Error(
          "Checkout access was not returned. Refresh the app before paying.",
        );
      }
      checkoutTokenRef.current = intent.checkoutToken;
      intentFingerprintRef.current = fingerprint;
      setIntentId(currentIntentId);
      if (intent.builtTransaction?.transaction) {
        builtTransactionRef.current = toBuiltPaymentTransaction(
          currentIntentId,
          intent.builtTransaction,
        );
      }
    }
    return currentIntentId;
  } catch (error) {
    setIntentId(null);
    idempotencyKeyRef.current = null;
    checkoutTokenRef.current = null;
    intentFingerprintRef.current = null;
    builtTransactionRef.current = null;
    showError(
      getPaymentErrorMessage(asPaymentError(error) as unknown as AxiosError),
    );
    return null;
  }
}
