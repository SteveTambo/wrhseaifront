import { http } from "./httpClient";

export type MerchantAgentScope =
  | "catalog:read"
  | "catalog:write"
  | "catalog:publish"
  | "catalog:manage"
  | "store:write"
  | "orders:read"
  | "messages:read"
  | "messages:write";

export interface MerchantAgentKey {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: MerchantAgentScope[];
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  key?: string;
}

export async function fetchMerchantAgentKeys() {
  const { data } = await http.get<{ data: MerchantAgentKey[] }>(
    "/merchant-agent-keys",
  );
  return data.data;
}

export async function createMerchantAgentKey(input: {
  name: string;
  scopes: MerchantAgentScope[];
}) {
  const { data } = await http.post<{ data: MerchantAgentKey }>(
    "/merchant-agent-keys",
    input,
  );
  return data.data;
}

export async function rotateMerchantAgentKey(
  id: string,
  input: { name: string; scopes: MerchantAgentScope[] },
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
