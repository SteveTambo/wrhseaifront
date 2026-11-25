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
 * Whether checkout offers a choice of payment network. Solana is the default and the only
 * network for Solflare and the mobile wallet. EVM networks are offered to buyers with a
 * supported EVM wallet installed, to Phantom-connected buyers, or to buyers already on EVM.
 */
export function showChainPicker({
  evmAvailable,
  solanaAddress,
  walletId,
  onEvm,
  evmWalletAvailable = false,
}: {
  evmAvailable: boolean;
  solanaAddress: string | null;
  walletId: string | null | undefined;
  onEvm: boolean;
  evmWalletAvailable?: boolean;
}): boolean {
  if (!evmAvailable) return false;
  return (
    onEvm ||
    evmWalletAvailable ||
    (Boolean(solanaAddress) && walletId === "phantom")
  );
}
