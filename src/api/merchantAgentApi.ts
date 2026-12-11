import { http } from "./httpClient";

export type MerchantAgentScope =
  | "catalog:read"
  | "catalog:draft"
  | "catalog:write"
  | "catalog:publish"
  | "catalog:direct_publish"
  | "catalog:manage"
  | "store:write"
  | "orders:read"
  | "orders:manage"
  | "messages:read"
  | "messages:write"
  | "agent-chat:worker";

export type BuyerAgentScope =
  "checkout:purchase" | "wishlist:read" | "wishlist:track";

export type AgentScope = MerchantAgentScope | BuyerAgentScope;
export type AgentKeyKind = "MERCHANT" | "BUYER" | "LEGACY";

export interface MerchantAgentKey {
  id: string;
  name: string;
  kind: AgentKeyKind;
  keyPrefix: string;
  scopes: AgentScope[];
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  key?: string;
}

export interface MerchantAgentAction {
  id: string;
  agentKeyId: string;
  keyName: string;
  toolName: string;
  targetId: string | null;
  allowed: boolean;
  createdAt: string;
}

export interface MerchantAgentSubscription {
  tier: "FREE" | "PRO";
  proUntil: string | null;
  pendingIntentId: string | null;
  monthlyPriceUsdc: number;
  periodDays: number;
  /** A Pro payment exists that fetchMerchantAgentProReceipt can show. */
  hasReceipt?: boolean;
}

export async function fetchMerchantAgentSubscription() {
  const { data } = await http.get<{ data: MerchantAgentSubscription }>(
    "/merchant-agent-keys/subscription",
  );
  return data.data;
}

export interface MerchantAgentProReceipt {
  intentId: string;
  paidAt: string | null;
  proUntil?: string | null;
  paymentMethod: string;
  walletAddress: string | null;
  txSignature: string | null;
  netAmount: number;
  vatAmount: number;
  transactionFee: number;
  total: number;
}

// GET /api/merchant-agent-keys/subscription/receipt: the last Pro payment,
// read from IVANA, for the PDF receipt.
export async function fetchMerchantAgentProReceipt() {
  const { data } = await http.get<{ data: MerchantAgentProReceipt }>(
    "/merchant-agent-keys/subscription/receipt",
  );
  return data.data;
}

export async function fetchMerchantAgentProReceipts() {
  const { data } = await http.get<{ data: MerchantAgentProReceipt[] }>(
    "/merchant-agent-keys/subscription/receipts",
  );
  return data.data;
}

// `replaceIntentId` names the pending intent a refused wallet attempt was
// using; the API replaces it once the payment service retires it.
export async function createMerchantAgentProIntent(
  idempotencyKey: string,
  replaceIntentId?: string | null,
) {
  const { data } = await http.post<{ data: { intentId: string } }>(
    "/merchant-agent-keys/subscription/intent",
    { idempotencyKey, replaceIntentId: replaceIntentId || undefined },
  );
  return data.data;
}

export async function activateMerchantAgentPro(intentId: string) {
  const { data } = await http.post<{ data: { tier: "PRO"; proUntil: string } }>(
    "/merchant-agent-keys/subscription/activate",
    { intentId },
  );
  return data.data;
}

export async function fetchMerchantAgentKeys() {
  const { data } = await http.get<{ data: MerchantAgentKey[] }>(
    "/merchant-agent-keys",
  );
  return data.data;
}

export async function fetchMerchantAgentActions() {
  const { data } = await http.get<{ data: MerchantAgentAction[] }>(
    "/merchant-agent-keys/actions",
  );
  return data.data;
}

export async function createMerchantAgentKey(input: {
  name: string;
  scopes: MerchantAgentScope[];
  currentPassword: string;
}) {
  const { data } = await http.post<{ data: MerchantAgentKey }>(
    "/merchant-agent-keys",
    input,
  );
  return data.data;
}

export async function rotateMerchantAgentKey(
  id: string,
  input: {
    name: string;
    scopes: MerchantAgentScope[];
    currentPassword: string;
  },
) {
  const { data } = await http.post<{ data: MerchantAgentKey }>(
    `/merchant-agent-keys/${encodeURIComponent(id)}/rotate`,
    input,
  );
  return data.data;
}

export async function revokeMerchantAgentKey(id: string) {
  await http.delete(`/merchant-agent-keys/${encodeURIComponent(id)}`);
}

export async function deleteMerchantAgentKey(id: string) {
  await http.delete(`/merchant-agent-keys/${encodeURIComponent(id)}/record`);
}
