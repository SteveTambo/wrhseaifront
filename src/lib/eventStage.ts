// Mirrors the EventStage enum in wrhseapi's schema.prisma. Only set on
// ticket products, so a missing label means "not a ticket" to callers.
export const EVENT_STAGE_LABELS = {
  upcoming: "Upcoming",
  early_bird: "Early bird",
  advance: "Advance",
  sold_out: "Sold out",
};

const stageValueOf = (value: unknown) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

type StageFields = { eventStage?: unknown; ticketType?: unknown };

// Tickets arrive flat or with a nested product, so read the stage from
// either shape.
export function ticketStageLabel(
  ticket:
    | (StageFields & { product?: StageFields; item?: StageFields })
    | null
    | undefined,
) {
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
    ? (stage as keyof typeof EVENT_STAGE_LABELS)
    : null;
  return (
    (knownStage && EVENT_STAGE_LABELS[knownStage]) ||
    (typeof rawStage === "string" && rawStage.trim()) ||
    "Unknown"
  );
}
