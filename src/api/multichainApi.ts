import { z } from "zod/mini";
import { http } from "./httpClient";
import { PAYMENT_REQUEST_TIMEOUT_MS } from "../lib/paymentRequestTimeout";
import { isCartSize } from "../lib/shoeSizes";
import { config } from "../config";

export const chainSchema = z.looseObject({
  chain: z.string(),
  name: z.string(),
  ready: z.boolean(),
  enabled: z.boolean(),
  chainId: z.optional(z.number().check(z.int())),
  rpcUrl: z.optional(z.string().check(z.url())),
  explorerUrl: z.optional(z.nullable(z.string().check(z.url()))),
  tokenIdentifier: z.optional(z.string()),
  tokenSymbol: z.optional(z.string()),
  paymentContract: z.optional(z.string()),
  paymentMode: z.optional(z.string()),
  confirmationPolicy: z.optional(z.string()),
  testnet: z.optional(z.boolean()),
  nativeCurrency: z.optional(
    z.object({ name: z.string(), symbol: z.string(), decimals: z.number() }),
  ),
});
export type PaymentChain = z.infer<typeof chainSchema>;
export const evmIntentSchema = z.looseObject({
  intentId: z.string().check(z.regex(/^evm:\d+:/)),
  chain: z.string(),
  chainId: z.number().check(z.int()),
  checkoutToken: z.string().check(z.minLength(1)),
  expiresAt: z.string(),
  status: z.string(),
  amountUnits: z.string().check(z.regex(/^\d+$/)),
  payer: z.string(),
  tokenIdentifier: z.string(),
  paymentContract: z.optional(z.string()),
  routerCallData: z.optional(z.string()),
  escrowCallData: z.optional(z.string()),
  paymentMode: z.optional(z.string()),
  confirmationPolicy: z.string(),
  transfers: z
    .array(
      z.object({
        to: z.string(),
        amountUnits: z.string().check(z.regex(/^\d+$/)),
      }),
    )
    .check(z.minLength(1)),
  legs: z.optional(
    z.nullable(
      z.array(
        z.object({
          recipient: z.string(),
          amountUnits: z.string(),
          paid: z.boolean(),
          confirmed: z.optional(z.boolean()),
          txHash: z.optional(z.nullable(z.string())),
        }),
      ),
    ),
  ),
  breakdown: z.object({
    netAmount: z.number(),
    vatAmount: z.number(),
    transactionFee: z.number(),
    total: z.number(),
    currency: z.literal("USDC"),
    supplierAmounts: z.optional(
      z.array(
        z.object({
          supplierWallet: z.string(),
          amount: z.number().check(z.nonnegative()),
        }),
      ),
    ),
  }),
  catalogItems: z.array(
    z.object({
      productId: z.union([z.string(), z.number()]),
      title: z.string(),
      quantity: z.number(),
      unitPriceUsdc: z.number(),
      size: z.optional(z.string().check(z.refine(isCartSize))),
      eventStage: z.optional(z.nullable(z.string())),
      eventDate: z.optional(z.nullable(z.string())),
      admissionKind: z.optional(z.nullable(z.string())),
      cinema: z.optional(z.nullable(z.record(z.string(), z.unknown()))),
      seatIds: z.optional(z.array(z.string())),
    }),
  ),
});
export type EvmIntent = z.infer<typeof evmIntentSchema>;
export async function fetchCheckoutChains(
  productIds: Array<string | number>,
  signal?: AbortSignal,
) {
  const { data } = await http.post(
    "/webthree/checkout-chains",
    { productIds },
    { signal, timeout: PAYMENT_REQUEST_TIMEOUT_MS, idempotent: true },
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
  request?: { idempotent?: boolean },
) {
  const { data } = await http.post(
    "/webthree/evm/status",
    {
      checkoutToken: intent.checkoutToken,
      items: intent.catalogItems,
      ...(signature ? { signature } : {}),
    },
    {
      baseURL: config.publicApiUrl,
      timeout: PAYMENT_REQUEST_TIMEOUT_MS,
      // A quote this browser has not handed to a wallet must fail fast. The
      // waking retry would hold the pay button for up to 90s and the wallet
      // prompt would never open.
      idempotent: request?.idempotent !== false,
    },
  );
  return z
    .object({
      intentId: z.string(),
      chain: z.string(),
      status: z.string(),
      success: z.boolean(),
      safeToReplace: z.boolean(),
      // The engine is up, but this chain read failed. Do not send the payment again.
      deferred: z.optional(z.boolean()),
      signature: z.nullable(z.string()),
      walletAddress: z.string(),
      confirmationLevel: z.optional(z.nullable(z.string())),
      // Which settlement transfers the chain already shows as paid.
      legs: z.optional(
        z.nullable(z.array(z.looseObject({ paid: z.boolean() }))),
      ),
    })
    .parse(data);
}
