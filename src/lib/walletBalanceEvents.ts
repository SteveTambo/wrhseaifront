export const WALLET_BALANCE_REFRESH_EVENT = "wrhse:wallet-balance-refresh";

export function requestWalletBalanceRefresh() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(WALLET_BALANCE_REFRESH_EVENT));
  }
}
