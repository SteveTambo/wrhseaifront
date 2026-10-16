import { makePaymentsRequest } from "../../makePaymentsRequest";
import {
  toBuiltPaymentTransaction,
  type BuiltPaymentTransaction,
} from "../paymentTypes";

type PaymentMethod = "USDC" | "HBX";

/** Build a wallet transaction using the shared intent-payment API contract. */
export async function buildPaymentTransaction({
  intentId,
  walletAddress,
  paymentMethod,
}: {
  intentId: string;
  walletAddress: string;
  paymentMethod: PaymentMethod;
}): Promise<BuiltPaymentTransaction> {
  const response = await makePaymentsRequest.post(
    "/webthree/build-payment-transaction",
    { intentId, walletAddress, paymentMethod, feeMode: "buyer" },
  );
  return toBuiltPaymentTransaction(intentId, response.data);
}
