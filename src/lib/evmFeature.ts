/**
 * EVM stablecoin checkout (Base, Polygon) is a separate, opt-in flow. It is off unless
 * the build sets VITE_EVM_CHECKOUT=true, and while it is off the app makes no EVM
 * requests and shows no EVM UI, so Solana checkout is exactly as it was.
 */
export const EVM_CHECKOUT_ENABLED =
  import.meta.env.VITE_EVM_CHECKOUT === "true";

/** Arc's contract-backed atomic checkout can be rolled out independently. */
export const ARC_CHECKOUT_ENABLED =
  EVM_CHECKOUT_ENABLED && import.meta.env.VITE_ARC_CHECKOUT === "true";

/**
 * Whether checkout offers a choice of payment network. A merchant's available EVM
 * networks are selectable even before a wallet is connected, so scan-to-pay buyers
 * can explicitly choose Arc rather than being locked into Solana.
 */
export function showChainPicker({
  evmAvailable,
}: {
  evmAvailable: boolean;
  solanaAddress: string | null;
  walletId: string | null | undefined;
  onEvm: boolean;
  evmWalletAvailable?: boolean;
}): boolean {
  return evmAvailable;
}
