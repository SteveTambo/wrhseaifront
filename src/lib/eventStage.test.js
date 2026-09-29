// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { describe, expect, it } from "vitest";
import { ticketStageLabel } from "./eventStage";

describe("ticketStageLabel", () => {
  it.each([
    [{ eventStage: "early_bird" }, "Early bird"],
    [{ eventStage: "ADVANCE" }, "Advance"],
    [{ ticketType: "sold_out" }, "Sold out"],
    [{ product: { eventStage: "upcoming" } }, "Upcoming"],
    [{ product: { ticketType: "advance" } }, "Advance"],
  ])("reads the ticket stage from %o", (ticket, expected) => {
    expect(ticketStageLabel(ticket)).toBe(expected);
  });

  it("keeps a visible fallback for an incomplete ticket response", () => {
    expect(ticketStageLabel({ productTitle: "Concert" })).toBe("Unknown");
  });
});
