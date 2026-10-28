import type { EvmIntent } from "../api/multichainApi";
import i18n from "../i18n";

export type EvmAttempt = {
  key: string;
  fingerprint: string;
  request: Record<string, unknown>;
  intent?: EvmIntent;
  signature?: string;
  /** Transfer hashes this browser has submitted, by leg index, so a retry never pays a leg twice. */
  sent?: Record<string, string>;
  /**
   * A wallet batch (EIP-5792) this browser asked for. Saved before the request goes to the
   * wallet, then with its reference once known: if the answer is lost, a retry must follow the
   * first batch instead of sending a second one.
   */
  batch?: { id?: string };
  /**
   * Set when the attempt is created and removed (and saved) just before its first transfer is
   * handed to the wallet. While set, nothing can have been sent for it from this browser, so it
   * can be replaced at once, e.g. after a price change sends the buyer back to edit the cart.
   * Attempts saved before this field existed lack it and are treated as possibly sent.
   */
  beforeWallet?: true;
  /** The attempt key of this browser's own unpaid quote that this attempt replaces (an edited cart). */
  replaces?: string;
  unreadable?: boolean;
};
const KEY = "wrhse.multichain.checkout";
export function readEvmAttempt(): EvmAttempt | null {
  try {
    const value = localStorage.getItem(KEY) || sessionStorage.getItem(KEY);
    if (!value) return null;
    const attempt = JSON.parse(value) as EvmAttempt;
    if (
      !attempt ||
      typeof attempt.key !== "string" ||
      typeof attempt.fingerprint !== "string" ||
      !attempt.request ||
      typeof attempt.request !== "object" ||
      Array.isArray(attempt.request) ||
      (attempt.request.paymentChain !== undefined &&
        typeof attempt.request.paymentChain !== "string")
    )
      throw new Error(i18n.t("ui.evmPending.invalidSavedPayment"));
    return attempt;
  } catch {
    // Inaccessible or damaged storage must not permit a fresh charge.
    return {
      key: "unreadable",
      fingerprint: "unreadable",
      request: {},
      unreadable: true,
    };
  }
}
export function saveEvmAttempt(attempt: EvmAttempt) {
  localStorage.setItem(KEY, JSON.stringify(attempt));
  if (localStorage.getItem(KEY) !== JSON.stringify(attempt))
    throw new Error(i18n.t("ui.evmPending.browserStorageIsRequiredTo"));
}
export function clearEvmAttempt() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Best-effort cleanup when browser storage is unavailable.
  }
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Best-effort cleanup when browser storage is unavailable.
  }
}
