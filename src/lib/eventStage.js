// Mirrors the EventStage enum in wrhseapi's schema.prisma. Only set on
// ticket products, so a missing label means "not a ticket" to callers.
export const EVENT_STAGE_LABELS = {
  upcoming: "Upcoming",
  early_bird: "Early bird",
  advance: "Advance",
  sold_out: "Sold out",
};

/** @param {unknown} value */
const stageValueOf = (value) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

// Ticket responses have used both a flattened shape and a nested product
// shape over time. Keep the label mandatory at the display boundary so a
// valid ticket cannot silently lose its type when either shape is returned.
/**
 * @param {{ eventStage?: unknown, ticketType?: unknown, product?: { eventStage?: unknown, ticketType?: unknown }, item?: { eventStage?: unknown, ticketType?: unknown } } | null | undefined} ticket
 */
export function ticketStageLabel(ticket) {
  if (!ticket) return "Unknown";

  const rawStage =
    ticket.eventStage ||
    ticket.ticketType ||
    ticket.product?.eventStage ||
    ticket.product?.ticketType ||
    ticket.item?.eventStage ||
    ticket.item?.ticketType;
  const stage = stageValueOf(rawStage);

  const knownStage = Object.hasOwn(EVENT_STAGE_LABELS, stage)
    ? /** @type {keyof typeof EVENT_STAGE_LABELS} */ (stage)
    : null;
  return (
    (knownStage && EVENT_STAGE_LABELS[knownStage]) ||
    (typeof rawStage === "string" && rawStage.trim()) ||
    "Unknown"
  );
}
