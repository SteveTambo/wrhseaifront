import { z } from "zod";
import type { components } from "./generated/wrhseApiTypes";

const identifierSchema = z.union([z.string(), z.number()]);

export const orderSchema = z
  .object({
    id: identifierSchema.optional(),
    totalAmount: z.coerce.number().finite().optional(),
    status: z.string().optional(),
    createdAt: z.string().nullable().optional(),
  })
  .loose();

export const ticketSchema = z
  .object({
    id: identifierSchema.optional(),
    code: z.string().optional(),
    createdAt: z.string().nullable().optional(),
  })
  .loose();

export const scanResponseSchema = z.record(z.string(), z.unknown());
export type AnalyticsSummary =
  components["schemas"]["AnalyticsSummaryResponse"]["data"];

export const analyticsSummarySchema: z.ZodType<AnalyticsSummary> = z.object({
  range: z.object({ days: z.number(), from: z.string(), to: z.string() }),
  summary: z.object({
    sales: z.number(),
    grossSales: z.number(),
    refunds: z.number(),
    netSales: z.number(),
    refundedOrders: z.number().int(),
    orders: z.number().int(),
    units: z.number(),
  }),
  comparison: z.object({
    days: z.number(),
    previous: z.object({
      sales: z.number(),
      orders: z.number().int(),
      units: z.number(),
    }),
  }),
  areas: z.array(
    z.object({
      slug: z.string(),
      name: z.string(),
      sales: z.number(),
      units: z.number(),
      orders: z.number().int(),
    }),
  ),
  products: z.array(
    z.object({
      productId: z.number().int().nullable(),
      title: z.string(),
      sales: z.number(),
      units: z.number(),
      orders: z.number().int(),
    }),
  ),
  timeline: z.array(
    z.object({
      date: z.string(),
      sales: z.number(),
      orders: z.number().int(),
    }),
  ),
  donations: z.object({
    amount: z.number(),
    count: z.number().int(),
    average: z.number(),
  }),
  payments: z.array(
    z.object({
      method: z.string(),
      sales: z.number(),
      orders: z.number().int(),
    }),
  ),
  events: z.array(
    z.object({
      productId: z.number().int(),
      title: z.string().nullable(),
      eventDate: z.string().nullable(),
      sold: z.number().int(),
      redeemed: z.number().int(),
      valid: z.number().int(),
    }),
  ),
});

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
