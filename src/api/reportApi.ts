import { makeRequest } from "../makeRequest";

export type ReportTargetType = "STORE" | "PRODUCT";

export interface ReportTargetInput {
  targetType: ReportTargetType;
  targetId: string | number;
  reason: string;
}

export interface ReportResponse {
  message?: string;
}

// Report a store or product. Requires login.
export async function reportTarget({
  targetType,
  targetId,
  reason,
}: ReportTargetInput): Promise<ReportResponse> {
  const { data } = await makeRequest.post<ReportResponse>("/reports", {
    targetType,
    targetId,
    reason,
  });
  return data;
}
