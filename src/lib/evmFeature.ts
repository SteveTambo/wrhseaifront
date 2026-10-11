/**
 * EVM stablecoin checkout (Base, Polygon) is a separate, opt-in flow. It is off unless
 * the build sets VITE_EVM_CHECKOUT=true, and while it is off the app makes no EVM
 * requests and shows no EVM UI, so Solana checkout is exactly as it was.
 */
export const EVM_CHECKOUT_ENABLED =
  import.meta.env.VITE_EVM_CHECKOUT === "true";

/**
 * Whether checkout offers a choice of payment network. Solana is the default and the only
 * network for Solflare and the mobile wallet. Other networks are offered to a buyer whose
 * connected wallet is Phantom (it holds Solana and EVM accounts together), and stay offered
 * to a buyer already on an EVM network so they can always switch back.
 */
export function showChainPicker({
  evmAvailable,
  solanaAddress,
  walletId,
  onEvm,
}: {
  evmAvailable: boolean;
  solanaAddress: string | null;
  walletId: string | null | undefined;
  onEvm: boolean;
}): boolean {
  if (!evmAvailable) return false;
  return onEvm || (Boolean(solanaAddress) && walletId === "phantom");
}
