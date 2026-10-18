import axios from "axios";
import { z } from "zod";
import { attachApiErrorNormalizer } from "./lib/apiError";
import { getCreateIntentUrl } from "./config";

const customerSchema = z.record(z.string(), z.unknown());

const lineItemSchema = z
  .object({
    productId: z.union([z.string(), z.number()]).optional(),
    type: z.string().optional(),
    storeId: z.union([z.string(), z.number()]).optional(),
    title: z.string().optional(),
    unitPriceUsdc: z.number().finite().optional(),
    quantity: z.number().finite().optional(),
    size: z.enum(["S", "M", "L", "XL", "XXL"]).optional(),
    seatIds: z.array(z.string()).optional(),
  })
  .loose();

const supplierAmountSchema = z
  .object({
    supplierWallet: z.string().optional(),
    amount: z.number().finite().optional(),
  })
  .loose();

const breakdownSchema = z
  .object({
    netAmount: z.number().finite().optional(),
    vatAmount: z.number().finite().optional(),
    transactionFee: z.number().finite().optional(),
    total: z.number().finite().optional(),
    currency: z.string().min(1).optional(),
    supplierAmounts: z.array(supplierAmountSchema).optional(),
  })
  .loose();

const catalogItemSchema = z.object({
  productId: z.union([z.string(), z.number()]),
  title: z.string().optional(),
  quantity: z.number().int().positive(),
  unitPriceUsdc: z.number().finite().nonnegative(),
  size: z.enum(["S", "M", "L", "XL", "XXL"]).optional(),
  admissionKind: z.string().nullable().optional(),
  cinema: z.record(z.string(), z.unknown()).nullable().optional(),
  seatIds: z.array(z.string()).optional(),
});

const builtTransactionSchema = z
  .object({
    orderId: z.string().min(1),
    transaction: z.string().min(1),
    blockhash: z.string().optional(),
    lastValidBlockHeight: z.union([z.number(), z.string()]).optional(),
  })
  .loose();

export const paymentIntentResponseSchema = z
  .object({
    intentId: z.string().trim().min(1),
    expiresAt: z.string().datetime({ offset: true }).optional(),
    checkoutToken: z.string().min(1).optional(),
    builtTransaction: builtTransactionSchema.optional(),
    breakdown: breakdownSchema.optional(),
    catalogItems: z.array(catalogItemSchema).optional(),
  })
  .loose();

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

const client = axios.create({ timeout: 20000 });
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
    throw new Error(
      "VITE_CREATE_INTENT_URL is not set. Point it at your apiwrhse deployment's /api/webthree/create-payment-intent route.",
    );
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

  return result.data;
}
