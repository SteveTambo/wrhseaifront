import { z } from "zod/mini";
import i18n from "../i18n";
import type { CreatePaymentIntentInput } from "../createPaymentIntent";

const KEY = "wrhse.cinema.checkout";
const schema = z.object({
  key: z.string().check(z.minLength(1)),
  fingerprint: z.string().check(z.minLength(1)),
  request: z.looseObject({
    cinemaCheckout: z.literal(true),
    customer: z.record(z.string(), z.unknown()),
    lineItems: z.array(z.record(z.string(), z.unknown())).check(z.minLength(1)),
    paymentMethod: z.enum(["USDC", "HBX"]),
    walletAddress: z.optional(z.string()),
  }),
});
type CinemaCheckoutAttempt = z.infer<typeof schema>;
export class CinemaCheckoutRecoveryError extends Error {}

/** Prices are server-owned; a reprice must still recover the same reserved seats. */
export function cinemaCreationFingerprint(request: CreatePaymentIntentInput) {
  return JSON.stringify([
    request.lineItems
      .map((item) => [
        String(item.productId),
        item.quantity,
        Array.isArray(item.seatIds) ? [...item.seatIds].sort() : [],
      ])
      .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
    request.customer,
    request.paymentMethod,
    request.walletAddress ?? null,
  ]);
}

export function readCinemaCheckoutAttempt(): CinemaCheckoutAttempt | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? schema.parse(JSON.parse(raw)) : null;
  } catch {
    throw new CinemaCheckoutRecoveryError(
      "Your saved cinema checkout could not be read. Restore browser storage before paying again.",
    );
  }
}

/**
 * Like readCinemaCheckoutAttempt, but unreadable storage only blocks a cart
 * that has a cinema line. Any other cart pays as usual: a corrupt cinema
 * record must not lock buyers out of unrelated checkouts.
 */
export function readCinemaCheckoutAttemptFor(cinemaCart: boolean) {
  try {
    return readCinemaCheckoutAttempt();
  } catch (error) {
    if (cinemaCart) throw error;
    return null;
  }
}

export function saveCinemaCheckoutAttempt(
  request: CreatePaymentIntentInput,
  key: string,
) {
  const attempt = schema.parse({
    key,
    fingerprint: cinemaCreationFingerprint(request),
    request,
  });
  const raw = JSON.stringify(attempt);
  try {
    localStorage.setItem(KEY, raw);
    if (localStorage.getItem(KEY) !== raw)
      throw new Error(i18n.t("ui.cinemaCheckoutAttempt.storageDidNotPersist"));
  } catch {
    throw new CinemaCheckoutRecoveryError(
      "Browser storage is required to recover your cinema seats before paying.",
    );
  }
  return attempt;
}

export function clearCinemaCheckoutAttempt() {
  try {
    localStorage.removeItem(KEY);
    return true;
  } catch {
    // Receipt/cart completion must not fail because storage became unavailable.
    return false;
  }
}
