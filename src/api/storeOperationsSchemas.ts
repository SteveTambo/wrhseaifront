import { z } from "zod/mini";
import type { components } from "./generated/wrhseApiTypes";

const identifierSchema = z.union([z.string(), z.number()]);

export const orderSchema = z.looseObject({
  id: z.optional(identifierSchema),
  totalAmount: z.optional(z.coerce.number()),
  status: z.optional(z.string()),
  createdAt: z.optional(z.nullable(z.string())),
});

export const ticketSchema = z.looseObject({
  id: z.optional(identifierSchema),
  code: z.optional(z.string()),
  createdAt: z.optional(z.nullable(z.string())),
});

export const scanResponseSchema = z.record(z.string(), z.unknown());
export type AnalyticsSummary =
  components["schemas"]["AnalyticsSummaryResponse"]["data"];

export const analyticsSummarySchema: z.ZodMiniType<AnalyticsSummary> = z.object(
  {
    range: z.object({ days: z.number(), from: z.string(), to: z.string() }),
    summary: z.object({
      sales: z.number(),
      grossSales: z.number(),
      refunds: z.number(),
      netSales: z.number(),
      refundedOrders: z.number().check(z.int()),
      orders: z.number().check(z.int()),
      units: z.number(),
    }),
    comparison: z.object({
      days: z.number(),
      previous: z.object({
        sales: z.number(),
        orders: z.number().check(z.int()),
        units: z.number(),
      }),
    }),
    areas: z.array(
      z.object({
        slug: z.string(),
        name: z.string(),
        sales: z.number(),
        units: z.number(),
        orders: z.number().check(z.int()),
      }),
    ),
    products: z.array(
      z.object({
        productId: z.nullable(z.number().check(z.int())),
        title: z.string(),
        sales: z.number(),
        units: z.number(),
        orders: z.number().check(z.int()),
      }),
    ),
    timeline: z.array(
      z.object({
        date: z.string(),
        sales: z.number(),
        orders: z.number().check(z.int()),
      }),
    ),
    donations: z.object({
      amount: z.number(),
      count: z.number().check(z.int()),
      average: z.number(),
    }),
    payments: z.array(
      z.object({
        method: z.string(),
        sales: z.number(),
        orders: z.number().check(z.int()),
      }),
    ),
    events: z.array(
      z.object({
        productId: z.number().check(z.int()),
        title: z.nullable(z.string()),
        eventDate: z.nullable(z.string()),
        sold: z.number().check(z.int()),
        redeemed: z.number().check(z.int()),
        valid: z.number().check(z.int()),
      }),
    ),
  },
);

export const paginatedOrdersSchema = z.object({
  orders: z.array(orderSchema),
  page: z.optional(z.coerce.number()),
  pageSize: z.optional(z.coerce.number()),
  totalCount: z.optional(z.coerce.number()),
});

export const paginatedTicketsSchema = z.object({
  tickets: z.array(ticketSchema),
  page: z.optional(z.coerce.number()),
  pageSize: z.optional(z.coerce.number()),
  totalCount: z.optional(z.coerce.number()),
});

export function parseScanResponse(value: unknown) {
  return scanResponseSchema.parse(value);
}

export type Order = z.infer<typeof orderSchema>;
export type Ticket = z.infer<typeof ticketSchema>;
export type ScanResponse = z.infer<typeof scanResponseSchema>;
