import { z } from "zod";

const identifierSchema = z.union([z.string(), z.number()]);

export const orderSchema = z
  .object({
  id: identifierSchema.optional(),
  totalAmount: z.coerce.number().finite().optional(),
  })
  .passthrough();

export const ticketSchema = z
  .object({
  id: identifierSchema.optional(),
  code: z.string().optional(),
  })
  .passthrough();

export const scanResponseSchema = z.record(z.string(), z.unknown());
export const analyticsSummarySchema = z.record(z.string(), z.unknown());

export const paginatedOrdersSchema = z.object({
  orders: z.array(orderSchema),
  page: z.coerce.number().finite().optional(),
  pageSize: z.coerce.number().finite().optional(),
  totalCount: z.coerce.number().finite().optional(),
});

export const paginatedTicketsSchema = z.object({
  tickets: z.array(ticketSchema),
  page: z.coerce.number().finite().optional(),
  pageSize: z.coerce.number().finite().optional(),
  totalCount: z.coerce.number().finite().optional(),
});

export function parseScanResponse(value: unknown) {
  return scanResponseSchema.parse(value);
}

export type Order = z.infer<typeof orderSchema>;
export type Ticket = z.infer<typeof ticketSchema>;
export type ScanResponse = z.infer<typeof scanResponseSchema>;
export type AnalyticsSummary = z.infer<typeof analyticsSummarySchema>;
