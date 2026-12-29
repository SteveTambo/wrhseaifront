import axios from "axios";
import i18n from "./i18n";
import { z } from "zod/mini";
import { attachApiErrorNormalizer } from "./lib/apiError";
import { attachIdempotentRetry } from "./lib/httpRetry";
import { config, getCreateIntentUrl } from "./config";
import { isCartSize } from "./lib/shoeSizes";
import { PAYMENT_REQUEST_TIMEOUT_MS } from "./lib/paymentRequestTimeout";

const customerSchema = z.record(z.string(), z.unknown());

const lineItemSchema = z.looseObject({
  productId: z.optional(z.union([z.string(), z.number()])),
  type: z.optional(z.string()),
  storeId: z.optional(z.union([z.string(), z.number()])),
  title: z.optional(z.string()),
  unitPriceUsdc: z.optional(z.number()),
  quantity: z.optional(z.number()),
  size: z.optional(z.string().check(z.refine(isCartSize))),
  seatIds: z.optional(z.array(z.string())),
});

const supplierAmountSchema = z.looseObject({
  supplierWallet: z.optional(z.string()),
  amount: z.optional(z.number()),
});

const breakdownSchema = z.looseObject({
  netAmount: z.optional(z.number()),
  vatAmount: z.optional(z.number()),
  transactionFee: z.optional(z.number()),
  total: z.optional(z.number()),
  currency: z.optional(z.string().check(z.minLength(1))),
  supplierAmounts: z.optional(z.array(supplierAmountSchema)),
});

const catalogItemSchema = z.object({
  productId: z.union([z.string(), z.number()]),
  title: z.optional(z.string()),
  quantity: z.number().check(z.int()).check(z.positive()),
  unitPriceUsdc: z.number().check(z.nonnegative()),
  size: z.optional(z.string().check(z.refine(isCartSize))),
  admissionKind: z.optional(z.nullable(z.string())),
  cinema: z.optional(z.nullable(z.record(z.string(), z.unknown()))),
  seatIds: z.optional(z.array(z.string())),
});

const builtTransactionSchema = z.looseObject({
  orderId: z.string().check(z.minLength(1)),
  transaction: z.string().check(z.minLength(1)),
  blockhash: z.optional(z.string()),
  lastValidBlockHeight: z.optional(z.union([z.number(), z.string()])),
});

export const paymentIntentResponseSchema = z.looseObject({
  intentId: z.string().check(z.trim()).check(z.minLength(1)),
  expiresAt: z.optional(z.string().check(z.iso.datetime({ offset: true }))),
  checkoutToken: z.optional(z.string().check(z.minLength(1))),
  builtTransaction: z.optional(builtTransactionSchema),
  breakdown: z.optional(breakdownSchema),
  catalogItems: z.optional(z.array(catalogItemSchema)),
  paymentMode: z.optional(z.string()),
  escrowProgramId: z.optional(z.string()),
});

export type PaymentIntentResponse = z.infer<typeof paymentIntentResponseSchema>;

export interface CreatePaymentIntentInput {
  cinemaCheckout?: boolean;
  customer: Record<string, unknown>;
  lineItems: Array<Record<string, unknown>>;
  paymentMethod?: "HBX" | "USDC";
  merchantReference?: string;
  idempotencyKey?: string;
  walletAddress?: string;
}

const client = axios.create({
  timeout: PAYMENT_REQUEST_TIMEOUT_MS,
  withCredentials: true,
  idempotent: true,
});
attachIdempotentRetry(client);
attachApiErrorNormalizer(client);

export async function createPaymentIntent({
  cinemaCheckout,
  customer,
  lineItems,
  paymentMethod = "USDC",
  merchantReference,
  idempotencyKey,
  walletAddress,
}: CreatePaymentIntentInput): Promise<PaymentIntentResponse> {
  const url = getCreateIntentUrl();
  if (!url) {
    throw new Error(i18n.t("ui.createPaymentIntent.viteCreateIntentUrlIs"));
  }

  const request = {
    ...(cinemaCheckout ? { cinemaCheckout } : {}),
    checkoutProtocol: 1,
    customer: customerSchema.parse(customer),
    lineItems: z.array(lineItemSchema).parse(lineItems),
    paymentMethod,
    merchantReference,
    idempotencyKey,
    walletAddress,
  };
  const { data } = await client.post(url, request);

  const result = paymentIntentResponseSchema.safeParse(data);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    const path = firstIssue?.path.join(".");
    let detail = firstIssue?.message || "response was malformed";
    if (!path) detail = "response was not an object";
    else if (path === "intentId") detail = "intentId was missing or blank";
    else if (path.startsWith("breakdown.")) {
      detail = `${path} was not a finite number`;
    }
    throw new Error(`Payment intent response was malformed: ${detail}.`);
  }

  if (result.data.paymentMode === "solana-escrow") {
    if (
      !config.solanaEscrowCheckout ||
      config.solanaCluster !== "devnet" ||
      !config.solanaEscrowProgramId ||
      result.data.escrowProgramId !== config.solanaEscrowProgramId
    ) {
      throw new Error(
        "Solana escrow checkout is not enabled for this verified program.",
      );
    }
  }

  return result.data;
}
