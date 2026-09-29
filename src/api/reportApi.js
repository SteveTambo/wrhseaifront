// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { makeRequest } from "../makeRequest";

// Report a store or product. Requires login.
export async function reportTarget({ targetType, targetId, reason }) {
  const { data } = await makeRequest.post("/reports", {
    targetType,
    targetId,
    reason,
  });
  return data;
}
