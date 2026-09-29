// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { makeRequest } from "../makeRequest";

// Buyer-facing moderation: flag a Store or Product with a reason. Requires
// a logged-in account (the httpOnly cookie makeRequest already sends) —
// see wrhseapi's routes/report.route.js. No "block" counterpart here, see
// ReportModal.jsx.
export async function reportTarget({ targetType, targetId, reason }) {
  const { data } = await makeRequest.post("/reports", {
    targetType,
    targetId,
    reason,
  });
  return data;
}
