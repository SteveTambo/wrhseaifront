import { z } from "zod/mini";
import { http as client } from "./httpClient";

// Cancelling an unpaid Solana Pay QR. The API asks the payment service to
// retire the intent, which it does only when nothing can still pay it; when it
// refuses, `reason` says why and the QR stays the only payable code.
export type ScanCancelResult = { retired: boolean; reason?: string };

const resultSchema = z.looseObject({
  retired: z.boolean(),
  reason: z.optional(z.string()),
});

const parse = (data: unknown): ScanCancelResult => {
  const parsed = resultSchema.parse((data as { data?: unknown })?.data);
  return { retired: parsed.retired, reason: parsed.reason };
};

// Store checkouts and donations: the checkout token proves who started it.
export async function cancelCheckoutScan(
  checkoutToken: string,
): Promise<ScanCancelResult> {
  const { data } = await client.post("/webthree/cancel-scan-intent", {
    checkoutToken,
  });
  return parse(data);
}

// Store listing, advertising and AI agents Pro fees (signed-in merchant).
export async function cancelFeeScan(
  intentId: string,
): Promise<ScanCancelResult> {
  const { data } = await client.post("/webthree/cancel-fee-scan-intent", {
    intentId,
  });
  return parse(data);
}
