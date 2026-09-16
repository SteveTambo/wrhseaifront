import { describe, expect, it } from "vitest";
import { ticketTypeLabel } from "./eventStage";

describe("ticketTypeLabel", () => {
  it.each([
    [{ eventStage: "early_bird" }, "Early bird"],
    [{ eventStage: "ADVANCE" }, "Advance"],
    [{ ticketType: "sold_out" }, "Sold out"],
    [{ product: { eventStage: "upcoming" } }, "Upcoming"],
    [{ product: { ticketType: "advance" } }, "Advance"],
  ])("reads the ticket type from %o", (ticket, expected) => {
    expect(ticketTypeLabel(ticket)).toBe(expected);
  });

  it("keeps a visible fallback for an incomplete ticket response", () => {
    expect(ticketTypeLabel({ productTitle: "Concert" })).toBe("Ticket");
  });
});
