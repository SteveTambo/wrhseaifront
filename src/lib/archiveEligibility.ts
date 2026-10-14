// Mirrors wrhseapi's lib/archiveEligibility.ts, which is the authority: an
// event can only be archived after its end day (UTC) has passed, a cinema
// screening after it has finished or been cancelled. This only decides whether
// the Archive button is offered.
const DAY_MS = 24 * 60 * 60 * 1000;

interface ArchivableProduct {
  eventStage?: unknown;
  eventDate?: unknown;
  cinemaScreening?: { status?: string | null; endsAt?: unknown } | null;
}

/** Why the product can't be archived yet, or null when it can. */
export function archiveBlockedReason(
  product: ArchivableProduct,
  now: Date = new Date(),
): string | null {
  const screening = product.cinemaScreening;
  if (screening) {
    if (screening.status === "CANCELLED") return null;
    const ends = new Date(screening.endsAt as string | Date);
    return !Number.isNaN(ends.getTime()) && ends.getTime() > now.getTime()
      ? "A screening can only be archived after it has finished."
      : null;
  }
  if (product.eventStage && product.eventDate) {
    const end = new Date(product.eventDate as string | Date);
    if (!Number.isNaN(end.getTime())) {
      const endDay = Date.UTC(
        end.getUTCFullYear(),
        end.getUTCMonth(),
        end.getUTCDate(),
      );
      if (now.getTime() < endDay + DAY_MS)
        return "An event can only be archived after it has ended.";
    }
  }
  return null;
}
