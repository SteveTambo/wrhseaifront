import { describe, expect, it } from "vitest";
import {
  orderSchema,
  paginatedOrdersSchema,
  paginatedTicketsSchema,
  ticketSchema,
} from "./storeOperationsSchemas";

describe("store operation response contracts", () => {
  it("normalizes order totals returned as decimal strings", () => {
    expect(orderSchema.parse({ id: 1, totalAmount: "25.50" })).toEqual({
      id: 1,
      totalAmount: 25.5,
    });
  });

  it("validates paginated order and ticket envelopes", () => {
    expect(
      paginatedOrdersSchema.parse({
        orders: [{ id: 1, totalAmount: 10 }],
        page: "1",
        pageSize: "10",
        totalCount: "1",
      }).totalCount,
    ).toBe(1);
    expect(
      paginatedTicketsSchema.parse({
        tickets: [{ id: 2, code: "ABC" }],
        page: 1,
        pageSize: 10,
        totalCount: 1,
      }).tickets,
    ).toEqual([expect.objectContaining({ code: "ABC" })]);
  });

  it("accepts backend ticket extension fields", () => {
    expect(
      ticketSchema.parse({ id: 2, code: "ABC", eventName: "Launch" }),
    ).toEqual(expect.objectContaining({ eventName: "Launch" }));
  });
});
