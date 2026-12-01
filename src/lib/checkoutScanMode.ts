/** Desktop Solana scan only. Phones, the Android wallet, and Arc stay on connect. */
export function checkoutOffersScan(input: {
  isEvm: boolean;
  paymentChain: string;
  mobile: boolean;
  androidWallet: boolean;
}) {
  if (input.mobile || input.androidWallet || input.isEvm) return false;
  return !input.paymentChain.startsWith("evm:");
}
