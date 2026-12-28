import { writeClient, withAccount } from "./storeApiClient";
export type CinemaRefundOrder = {
  id: number;
  reference: string;
  customerName?: string;
  netAmountUsdc: number;
  refunded: boolean;
  settlementMode?: string;
  refundPending?: boolean;
};
export async function cancelCinemaScreening(productId: string) {
  const { data } = await writeClient.post<{
    data: { orders: CinemaRefundOrder[] };
  }>(
    `/products/${encodeURIComponent(productId)}/cinema-cancel`,
    {},
    withAccount,
  );
  return data.data.orders;
}
export async function recordCinemaRefund(orderId: number, signature: string) {
  await writeClient.post(
    `/orders/${orderId}/cinema-refund`,
    { signature },
    withAccount,
  );
}
