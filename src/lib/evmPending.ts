import type { EvmIntent } from "../api/multichainApi";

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
      throw new Error("Invalid saved payment");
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
    throw new Error(
      "Browser storage is required to recover a payment after interruption.",
    );
}
export function clearEvmAttempt() {
  sessionStorage.removeItem(KEY);
  localStorage.removeItem(KEY);
}
