/** Desktop Solana scan, plus Arc Testnet scan. Phones stay on the connect button. */
export function checkoutOffersScan(input: {
  isEvm: boolean;
  paymentChain: string;
  mobile: boolean;
  androidWallet: boolean;
}) {
  if (input.mobile || input.androidWallet) return false;
  if (!input.isEvm) return true;
  return input.paymentChain === "evm:5042002";
}
