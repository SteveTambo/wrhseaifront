// Mirrors the EventStage enum in wrhseapi's schema.prisma. Only set on
// ticket products, so a missing label means "not a ticket" to callers.
export const EVENT_STAGE_LABELS = {
  upcoming: "Upcoming",
  early_bird: "Early bird",
  advance: "Advance",
  sold_out: "Sold out",
};
