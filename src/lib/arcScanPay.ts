import { z } from "zod/mini";
import { http } from "../api/httpClient";
import {
  evmIntentSchema,
  getEvmCheckoutStatus,
  type EvmIntent,
} from "../api/multichainApi";
import { recordOrder } from "../api/storeOrderApi";
import { sendEvmTransfers } from "./evmWallet";
import type { InjectedProvider } from "./evmWalletProvider";

export function metamaskArcPayUrl(origin: string, token: string) {
  const url = new URL(origin);
  url.pathname = `/pay/arc/${encodeURIComponent(token)}`;
  url.search = "";
  url.hash = "";
  return `https://metamask.app.link/dapp/${url.href}`;
}

export function canReplaceArcScan(status: string, expiresAt: string) {
  const expiry = Date.parse(expiresAt);
  return status !== "paid" && Number.isFinite(expiry) && expiry <= Date.now();
}

export function resumeBoundIntent<T extends { payer?: string | null }>(
  intent: T | null,
  walletAddress: string,
) {
  if (!intent?.payer) return null;
  return intent.payer.toLowerCase() === walletAddress.toLowerCase()
    ? intent
    : null;
}

export async function bindArcScanIntent(token: string, walletAddress: string) {
  const { data } = await http.post(
    `/webthree/evm/arc-scan/${encodeURIComponent(token)}/checkout`,
    { walletAddress },
  );
  return evmIntentSchema.parse(data);
}

const arcScanCancelSchema = z.object({
  cancelled: z.boolean(),
  reason: z.optional(z.enum(["bound", "paid"])),
});

export async function cancelUnboundArcScan(token: string) {
  const { data } = await http.post(
    `/webthree/evm/arc-scan/${encodeURIComponent(token)}/cancel`,
  );
  return arcScanCancelSchema.parse(data);
}

export async function intentForVisit<T extends { payer?: string | null }>(
  saved: T | null,
  walletAddress: string,
  bind: () => Promise<T>,
) {
  return resumeBoundIntent(saved, walletAddress) ?? bind();
}

/** Pays a bound Arc intent with the existing atomic batch, then records the order. */
export async function settleArcIntent(
  intent: EvmIntent,
  onStage: (stage: string) => void,
  rpc?: InjectedProvider,
) {
  let signature = "";
  await sendEvmTransfers(
    intent,
    intent.transfers.map((_, index) => index),
    {},
    onStage,
    (_index, hash) => {
      signature = hash;
    },
    undefined,
    rpc,
  );
  const status = await getEvmCheckoutStatus(intent, signature);
  if (!(
    status.success &&
    (status.status === "completed" ||
      (intent.paymentMode === "arc-escrow" && status.status === "funded")) &&
    status.signature
  ))
    throw new Error("This payment is still confirming.");
  return recordOrder({
    checkoutToken: intent.checkoutToken,
    externalOrderId: intent.intentId,
    productIds: intent.catalogItems.map((item) => item.productId),
    items: intent.catalogItems,
    paymentMethod: "USDC",
  });
}
