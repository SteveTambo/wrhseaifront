import { describe, expect, it } from "vitest";
import { ticketStageLabel } from "./eventStage";

const ticketCases: Array<[Parameters<typeof ticketStageLabel>[0], string]> = [
  [{ eventStage: "early_bird" }, "Early bird"],
  [{ eventStage: "ADVANCE" }, "Advance"],
  [{ ticketType: "sold_out" }, "Sold out"],
  [{ product: { eventStage: "upcoming" } }, "Upcoming"],
  [{ product: { ticketType: "advance" } }, "Advance"],
];

describe("ticketStageLabel", () => {
  it.each(ticketCases)("reads the ticket stage from %o", (ticket, expected) => {
    expect(ticketStageLabel(ticket)).toBe(expected);
  });

  it("keeps a visible fallback for an incomplete ticket response", () => {
    expect(ticketStageLabel({})).toBe("Unknown");
  });
});
