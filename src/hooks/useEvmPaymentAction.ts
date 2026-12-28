import { useRef, type MutableRefObject } from "react";
import i18n from "../i18n";
import type { Dispatch, UnknownAction } from "redux";
import { http } from "../api/httpClient";
import { evmIntentSchema, type EvmIntent } from "../api/multichainApi";
import { repriceCart } from "../redux/cartReducer";
import { canonicalShoeSize } from "../lib/shoeSizes";
import { PAYMENT_REQUEST_TIMEOUT_MS } from "../lib/paymentRequestTimeout";
import { readPendingPayment } from "../lib/pendingPayment";
import {
  clearEvmAttempt,
  consumeReplacedEvmAttempt,
  locallyUnsentEvmAttempt,
  readEvmAttempt,
  saveEvmAttempt,
  type EvmAttempt,
} from "../lib/evmPending";
import { sendEvmTransfers, waitUntilWalletIdle } from "../lib/evmWallet";
import { isUnstartedCheckoutRejection } from "../lib/checkoutCreation";
import { readCinemaCheckoutAttemptFor } from "../lib/cinemaCheckoutAttempt";
import {
  isAbandonableEvmAttempt,
  quoteHasNoPayment,
  readCheckoutProgress,
} from "./evmPaymentRecovery";
import { messageFor, type Product } from "./evmPaymentModel";

type PayInput = {
  products: Product[];
  customer: Record<string, unknown>;
  detectedCountry?: string;
  walletAddress?: string | null;
  paymentChain: string;
  validationError?: string | null;
  onQuoteChanged?: () => void;
};

type Recovery = (
  attempt: EvmAttempt,
) => Promise<"completed" | "expired" | "pending" | "rejected">;

type Options = {
  busy: MutableRefObject<boolean>;
  dispatch: Dispatch<UnknownAction>;
  recover: Recovery;
  setLoading: (value: boolean) => void;
  setError: (value: string | null) => void;
  setStage: (value: string | null) => void;
  setQuote: (value: EvmIntent["breakdown"] | null) => void;
};

async function prepareEvmAttempt(
  input: PayInput,
  options: Pick<Options, "dispatch" | "recover" | "setError" | "setQuote">,
) {
  const request = {
    checkoutProtocol: 1,
    ...(input.products.some((product) => product.admissionKind === "CINEMA")
      ? { cinemaCheckout: true }
      : {}),
    customer: { ...input.customer, country: input.detectedCountry },
    lineItems: input.products.map((item) => ({
      productId: item.id,
      quantity: item.quantity,
      ...(item.size ? { size: item.size } : {}),
      ...(item.seatIds?.length ? { seatIds: item.seatIds } : {}),
    })),
    walletAddress: input.walletAddress,
    paymentChain: input.paymentChain,
    paymentMethod: "USDC",
  };
  const fingerprint = JSON.stringify(request);
  let attempt = readEvmAttempt();
  let replaces: string | undefined;
  if (attempt) {
    const state = await options.recover(attempt);
    if (state === "completed") return null;
    if (state === "expired" || state === "rejected") attempt = null;
    else if (await quoteHasNoPayment(attempt)) {
      replaces = attempt.key;
      clearEvmAttempt();
      options.setQuote(null);
      attempt = null;
    } else if (await isAbandonableEvmAttempt(attempt)) {
      clearEvmAttempt();
      options.setQuote(null);
      attempt = null;
    } else if (
      locallyUnsentEvmAttempt(attempt) &&
      attempt.fingerprint !== fingerprint
    ) {
      // Nothing was handed to a wallet, so a failed Arc status check must not
      // stop a changed cart from starting a new quote.
      replaces = attempt.key;
      clearEvmAttempt();
      options.setQuote(null);
      attempt = null;
    } else if (attempt.fingerprint !== fingerprint) {
      options.setError(
        i18n.t("ui.useEvmPaymentAction.yourPreviousPaymentIsStill"),
      );
      return null;
    }
  }
  if (!attempt) {
    const replaced = replaces || consumeReplacedEvmAttempt();
    attempt = {
      key: crypto.randomUUID(),
      fingerprint,
      request,
      beforeWallet: true,
      ...(replaced ? { replaces: replaced } : {}),
    };
    saveEvmAttempt(attempt);
    let data;
    try {
      ({ data } = await http.post(
        "/webthree/create-payment-intent",
        {
          ...request,
          idempotencyKey: attempt.key,
          ...(attempt.replaces ? { replacesAttemptKey: attempt.replaces } : {}),
        },
        { timeout: PAYMENT_REQUEST_TIMEOUT_MS, idempotent: true },
      ));
    } catch (error) {
      if (isUnstartedCheckoutRejection(error)) clearEvmAttempt();
      throw error;
    }
    attempt.intent = evmIntentSchema.parse(data);
    saveEvmAttempt(attempt);
    options.setQuote(attempt.intent.breakdown);
    const quoted = attempt.intent.catalogItems;
    if (
      quoted.some(
        (item) =>
          input.products.find(
            (product) =>
              String(product.id) === String(item.productId) &&
              (canonicalShoeSize(product.size ?? "") ??
                product.size ??
                null) ===
                (canonicalShoeSize(item.size ?? "") ?? item.size ?? null),
          )?.price !== item.unitPriceUsdc,
      )
    ) {
      options.dispatch(repriceCart(quoted));
      options.setError(
        i18n.t("ui.useEvmPaymentAction.pricesChangedReviewTheUpdated"),
      );
      input.onQuoteChanged?.();
      return null;
    }
  }
  return { attempt, intent: attempt.intent! };
}

async function settleEvmTransfers(
  attempt: EvmAttempt,
  intent: EvmIntent,
  input: PayInput,
  options: Pick<Options, "recover" | "setError" | "setQuote" | "setStage">,
) {
  if (
    intent.chain !== input.paymentChain ||
    intent.payer.toLowerCase() !== input.walletAddress!.toLowerCase()
  ) {
    throw new Error(i18n.t("ui.useEvmPaymentAction.thisPaymentBelongsToA"));
  }
  // Nothing from this browser is in flight, so a pending nonce or a failed
  // chain-log read must not delay the confirmation prompt.
  if (!locallyUnsentEvmAttempt(attempt)) {
    options.setStage(
      i18n.t("ui.useEvmPaymentAction.checkingYourWalletForUnconfirmed"),
    );
    await waitUntilWalletIdle(input.walletAddress!);
  }
  const progress = await readCheckoutProgress(attempt, intent);
  if (progress.deferred === true && !locallyUnsentEvmAttempt(attempt)) {
    throw new Error(
      i18n.t("ui.useEvmPaymentAction.stillCheckingPreviousPayment"),
    );
  }
  if (
    progress.status === "completed" ||
    progress.status === "funded" ||
    progress.status === "confirming"
  ) {
    await options.recover(attempt);
    return;
  }
  if (progress.status !== "pending") {
    if (
      progress.status === "refunded" ||
      (progress.status === "expired" && progress.safeToReplace)
    ) {
      clearEvmAttempt();
      options.setQuote(null);
    }
    throw new Error(
      progress.status === "underpaid"
        ? i18n.t("ui.useEvmPaymentAction.thisPaymentIsClosedAnd")
        : i18n.t("ui.useEvmPaymentAction.thisPaymentIsNoLonger"),
    );
  }
  if (Date.parse(intent.expiresAt) <= Date.now())
    throw new Error(i18n.t("ui.useEvmPaymentAction.thisQuoteHasExpiredWait"));
  const unpaid = intent.transfers
    .map((_, index) => index)
    .filter((index) => !progress.legs?.[index]?.paid);
  if (unpaid.length) {
    try {
      await sendEvmTransfers(
        intent,
        unpaid,
        attempt.sent || {},
        options.setStage,
        (index, hash) => {
          attempt.sent = { ...attempt.sent, [index]: hash };
          attempt.signature ??= hash;
          saveEvmAttempt(attempt);
        },
        {
          saved: attempt.batch,
          save: (batch) => {
            attempt.batch = batch;
            saveEvmAttempt(attempt);
          },
        },
        undefined,
        () => {
          if (attempt.beforeWallet) {
            delete attempt.beforeWallet;
            saveEvmAttempt(attempt);
          }
        },
      );
      if (attempt.beforeWallet) {
        delete attempt.beforeWallet;
        saveEvmAttempt(attempt);
      }
    } catch (error) {
      const code = (error as { code?: number | string })?.code;
      const nothingSent = (error as { notSent?: boolean })?.notSent === true;
      if (
        ((error as { notSent?: boolean })?.notSent === true ||
          code === 4001 ||
          code === "ACTION_REJECTED") &&
        !attempt.signature &&
        !attempt.batch &&
        !Object.keys(attempt.sent || {}).length
      ) {
        delete attempt.beforeWallet;
        attempt.knownNotSent = true;
        saveEvmAttempt(attempt);
      }
      if (!nothingSent && code !== 4001 && code !== "ACTION_REJECTED") {
        options.setStage(
          i18n.t("ui.useEvmPaymentAction.checkingWhetherYourPaymentWent"),
        );
        for (let count = 0; count < 5; count++) {
          await new Promise((resolve) => setTimeout(resolve, 2000));
          if (
            (await options.recover(attempt).catch(() => "pending")) ===
            "completed"
          )
            return;
        }
      }
      throw error;
    }
  }
  options.setStage(
    i18n.t("ui.useEvmPaymentAction.checkingPaymentAndSettlement"),
  );
  for (let count = 0; count < 6; count++) {
    const state = await options.recover(attempt);
    if (state !== "pending") return;
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  options.setError(
    i18n.t("ui.useEvmPaymentAction.paymentIsStillBeingConfirmed"),
  );
}

/** A background recovery check holds `busy` briefly; wait for it to finish. */
async function waitForIdle(busy: MutableRefObject<boolean>, limitMs = 20000) {
  for (let waited = 0; busy.current && waited < limitMs; waited += 250) {
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return !busy.current;
}

export default function useEvmPaymentAction(options: Options) {
  // True while this action itself owns the payment (a second click is ignored).
  const paying = useRef(false);
  return async (input: PayInput) => {
    if (paying.current) return;
    if (input.validationError) {
      options.setError(input.validationError);
      return;
    }
    if (!input.walletAddress) {
      options.setError(
        i18n.t("ui.useEvmPaymentAction.connectAnEvmWalletBefore"),
      );
      return;
    }
    try {
      if (
        readCinemaCheckoutAttemptFor(
          input.products.some((product) => product.admissionKind === "CINEMA"),
        )
      ) {
        options.setError(
          i18n.t("ui.useEvmPaymentAction.resolveThePreviousSolanaCinema"),
        );
        return;
      }
    } catch (error) {
      options.setError(messageFor(error));
      return;
    }
    if (readPendingPayment("checkout") || readPendingPayment("checkout-scan")) {
      options.setError(
        i18n.t("ui.useEvmPaymentAction.resolveThePreviousSolanaPayment"),
      );
      return;
    }
    paying.current = true;
    options.setLoading(true);
    if (options.busy.current && !(await waitForIdle(options.busy))) {
      paying.current = false;
      options.setLoading(false);
      options.setError(
        i18n.t("ui.useEvmPaymentAction.stillCheckingPreviousPayment"),
      );
      return;
    }
    options.busy.current = true;
    options.setError(null);
    try {
      const prepared = await prepareEvmAttempt(input, options);
      if (prepared)
        await settleEvmTransfers(
          prepared.attempt,
          prepared.intent,
          input,
          options,
        );
    } catch (error) {
      options.setError(messageFor(error));
    } finally {
      options.busy.current = false;
      paying.current = false;
      options.setLoading(false);
      options.setStage(null);
    }
  };
}
