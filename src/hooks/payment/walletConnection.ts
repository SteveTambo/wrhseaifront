import { asPaymentError } from "../../lib/paymentTypes";
import i18n from "../../i18n";
import {
  clearStoredWallet,
  ensureConnected,
  getStoredWalletId,
} from "../../walletProviders";

/** Connect the selected wallet, clearing stale provider preferences on failure. */
export async function connectPaymentWallet(walletAddress: string) {
  const walletId = getStoredWalletId();
  if (!walletId) return null;
  try {
    return await ensureConnected(walletId, walletAddress);
  } catch (caughtError) {
    const error = asPaymentError(caughtError);
    if (
      error.message === "wallet_account_mismatch" ||
      error.message === "wallet_not_installed"
    ) {
      clearStoredWallet();
    }
    throw error;
  }
}

export function walletConnectionFailureMessage(caughtError: unknown): string {
  return asPaymentError(caughtError).message === "wallet_account_mismatch"
    ? i18n.t("ui.walletConnection.activeAccountChanged")
    : i18n.t("ui.walletConnection.connectWalletFirst");
}
