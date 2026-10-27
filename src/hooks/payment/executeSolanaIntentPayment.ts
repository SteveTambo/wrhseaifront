import type { Connection } from "@solana/web3.js";
import { makePaymentsRequest } from "../../makePaymentsRequest";
import {
  clearPendingPayment,
  savePendingPayment,
} from "../../lib/pendingPayment";
import { signSendConfirm } from "../../lib/signSendConfirm";
import { verifyPaymentWithRetry } from "../../lib/verifyPaymentWithRetry";
import type { PaymentFlow } from "../../lib/paymentTypes";

type PaymentMethod = "USDC" | "HBX";
type WalletProvider = Parameters<typeof signSendConfirm>[1];
type Transaction = Parameters<typeof signSendConfirm>[2];
type Confirmation = Awaited<ReturnType<typeof signSendConfirm>>;
type Verification = Awaited<ReturnType<typeof verifyPaymentWithRetry>>;

type Input = {
  connection: Connection;
  provider: WalletProvider;
  transaction: Transaction;
  flow: PaymentFlow;
  owner?: string;
  intentId: string;
  walletAddress: string;
  paymentMethod: PaymentMethod;
  checkoutToken?: string | null;
  checkoutOrder?: (signature: string) => unknown;
  onRegistrationRefused?: (refused: boolean) => void;
  onRegistered?: () => void;
  onSigned?: (confirmation: Confirmation) => void;
  onRetry?: () => void;
};

/** Registers, broadcasts, confirms and verifies one already-built Solana intent. */
export async function executeSolanaIntentPayment(
  input: Input,
): Promise<{ confirmation: Confirmation; verification: Verification }> {
  const {
    connection,
    provider,
    transaction,
    flow,
    owner,
    intentId,
    walletAddress,
    paymentMethod,
    checkoutToken,
    checkoutOrder,
    onRegistrationRefused,
    onRegistered,
    onSigned,
    onRetry,
  } = input;
  const confirmation = await signSendConfirm(
    connection,
    provider,
    transaction,
    {
      onRejected: () => clearPendingPayment(flow, owner),
      onSignature: async (signature, latestBlockhash) => {
        try {
          await makePaymentsRequest.post("/webthree/register-payment-attempt", {
            intentId,
            signature,
            blockhash: latestBlockhash.blockhash,
            lastValidBlockHeight: latestBlockhash.lastValidBlockHeight,
            walletAddress,
            paymentMethod,
          });
        } catch (error) {
          onRegistrationRefused?.(
            (error as { response?: { status?: number } })?.response?.status ===
              400,
          );
          throw error;
        }
        savePendingPayment(flow, {
          owner,
          intentId,
          signature,
          lastValidBlockHeight: latestBlockhash.lastValidBlockHeight,
          ...(checkoutToken === undefined ? {} : { checkoutToken }),
          ...(checkoutOrder ? { checkoutOrder: checkoutOrder(signature) } : {}),
          walletAddress,
          paymentMethod,
        });
        onRegistered?.();
      },
      ...(onRetry ? { onRetry } : {}),
    },
  );
  onSigned?.(confirmation);
  const verification = await verifyPaymentWithRetry({
    intentId,
    signature: confirmation.signature,
    walletAddress,
    paymentMethod,
  });
  return { confirmation, verification };
}
