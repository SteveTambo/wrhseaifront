// The payment API keeps one active fee intent per store or draft. When the one
// it holds has already been paid but not applied, it answers FEE_ALREADY_PAID
// with that intent instead of making another: the caller finishes it rather
// than paying a second time.
export function alreadyPaidIntentId(error: unknown): string | null {
  const body = (
    error as {
      response?: {
        data?: { error?: { code?: string; details?: { intentId?: unknown } } };
      };
    }
  )?.response?.data?.error;
  return body?.code === "FEE_ALREADY_PAID" &&
    typeof body.details?.intentId === "string" &&
    body.details.intentId
    ? body.details.intentId
    : null;
}
