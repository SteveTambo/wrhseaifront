export const WALLET_BALANCE_REFRESH_EVENT = "wrhse:wallet-balance-refresh";
export const WALLET_PROVIDER_CHANGED_EVENT = "wrhse:wallet-provider-changed";

export function requestWalletBalanceRefresh() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(WALLET_BALANCE_REFRESH_EVENT));
  }
}

export function requestWalletProviderChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(WALLET_PROVIDER_CHANGED_EVENT));
  }
}
