import { z } from "zod";
import { http } from "./httpClient";

export const chainSchema = z
  .object({
    chain: z.string(),
    name: z.string(),
    ready: z.boolean(),
    enabled: z.boolean(),
    chainId: z.number().int().optional(),
    rpcUrl: z.string().url().optional(),
    explorerUrl: z.string().url().nullable().optional(),
    tokenIdentifier: z.string().optional(),
    tokenSymbol: z.string().optional(),
    paymentContract: z.string().optional(),
    confirmationPolicy: z.string().optional(),
    testnet: z.boolean().optional(),
    nativeCurrency: z
      .object({ name: z.string(), symbol: z.string(), decimals: z.number() })
      .optional(),
  })
  .passthrough();
export type PaymentChain = z.infer<typeof chainSchema>;
export const evmIntentSchema = z
  .object({
    intentId: z.string().regex(/^evm:\d+:/),
    chain: z.string(),
    chainId: z.number().int(),
    checkoutToken: z.string().min(1),
    expiresAt: z.string(),
    status: z.string(),
    amountUnits: z.string().regex(/^\d+$/),
    payer: z.string(),
    tokenIdentifier: z.string(),
    confirmationPolicy: z.string(),
    // The exact USDC transfers to send, in order; `legs` says which are already paid.
    transfers: z
      .array(
        z.object({ to: z.string(), amountUnits: z.string().regex(/^\d+$/) }),
      )
      .min(1),
    legs: z
      .array(
        z.object({
          recipient: z.string(),
          amountUnits: z.string(),
          paid: z.boolean(),
          confirmed: z.boolean().optional(),
          txHash: z.string().nullable().optional(),
        }),
      )
      .nullable()
      .optional(),
    breakdown: z.object({
      netAmount: z.number().finite(),
      vatAmount: z.number().finite(),
      transactionFee: z.number().finite(),
      total: z.number().finite(),
      currency: z.literal("USDC"),
      supplierAmounts: z
        .array(
          z.object({
            supplierWallet: z.string(),
            amount: z.number().finite().nonnegative(),
          }),
        )
        .optional(),
    }),
    catalogItems: z.array(
      z.object({
        productId: z.union([z.string(), z.number()]),
        title: z.string(),
        quantity: z.number(),
        unitPriceUsdc: z.number(),
        size: z.enum(["S", "M", "L", "XL", "XXL"]).optional(),
        eventStage: z.string().nullable().optional(),
        eventDate: z.string().nullable().optional(),
        admissionKind: z.string().nullable().optional(),
        cinema: z.record(z.string(), z.unknown()).nullable().optional(),
        seatIds: z.array(z.string()).optional(),
      }),
    ),
  })
  .passthrough();
export type EvmIntent = z.infer<typeof evmIntentSchema>;
export async function fetchCheckoutChains(
  productIds: Array<string | number>,
  signal?: AbortSignal,
) {
  const { data } = await http.post(
    "/webthree/checkout-chains",
    { productIds },
    { signal },
  );
  return z.object({ chains: z.array(chainSchema) }).parse(data).chains;
}
export async function fetchMerchantChains() {
  const { data } = await http.get("/webthree/merchant-chains");
  return z.object({ chains: z.array(chainSchema) }).parse(data).chains;
}
export async function getEvmCheckoutStatus(
  intent: EvmIntent,
  signature?: string,
) {
  const { data } = await http.post("/webthree/evm/status", {
    checkoutToken: intent.checkoutToken,
    items: intent.catalogItems,
    ...(signature ? { signature } : {}),
  });
  return z
    .object({
      intentId: z.string(),
      chain: z.string(),
      status: z.string(),
      success: z.boolean(),
      safeToReplace: z.boolean(),
      signature: z.string().nullable(),
      walletAddress: z.string(),
      confirmationLevel: z.string().nullable().optional(),
      // Which settlement transfers the chain already shows as paid.
      legs: z
        .array(z.object({ paid: z.boolean() }).passthrough())
        .nullable()
        .optional(),
    })
    .parse(data);
}
