import { seatingFromInput, seatingCapacity } from "./cinemaSeats";
import i18n from "../i18n";
import type { CinemaSeating } from "./cinemaSeats";

export type CinemaDetails = {
  id?: string;
  movieTitle?: string;
  auditorium?: string;
  venueAddress?: string;
  timezone?: string;
  startsAt?: string;
  endsAt?: string;
  salesCloseAt?: string;
  admissionOpensAt?: string;
  admissionClosesAt?: string;
  capacity?: number | string;
  // Present when the screening sells named seats (see cinemaSeats.ts).
  seating?: CinemaSeating | null;
  // Seats already sold or held by someone else, from the API.
  takenSeats?: string[];
};
const timeFields = [
  "startsAt",
  "endsAt",
  "salesCloseAt",
  "admissionOpensAt",
  "admissionClosesAt",
] as const;
export type SeatingForm = {
  rows: number | string;
  seatsPerRow: number | string;
};
export type CinemaForm = Required<
  Omit<CinemaDetails, "id" | "seating" | "takenSeats">
> & { id?: string; seating: SeatingForm | null };

export const isAdmission = (item: unknown) => {
  if (!item || typeof item !== "object") return false;
  return (
    ("admissionKind" in item && item.admissionKind === "CINEMA") ||
    ("eventStage" in item && item.eventStage != null)
  );
};

// `locale` defaults to the runtime's own. Server-rendered markup passes a fixed
// one so the server and the browser's first render produce the same text.
export function screeningLabel(cinema?: CinemaDetails | null, locale?: string) {
  if (!cinema?.startsAt || !cinema?.timezone) return "";
  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone: cinema.timezone,
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(cinema.startsAt));
  } catch {
    return "Screening time unavailable";
  }
}

// Convert the merchant's venue-local input independently of the browser's zone.
// Reject skipped/repeated DST times rather than silently selling a different time.
export function screeningInstant(value: string, timezone: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value || ""))
    throw new Error(i18n.t("ui.cinema.enterTheScreeningDateAnd"));
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const desired = Date.parse(`${value}:00Z`);
  const matches = [];
  for (let offset = -14 * 60; offset <= 14 * 60; offset += 15) {
    const date = new Date(desired + offset * 60000);
    const parts = Object.fromEntries(
      formatter.formatToParts(date).map((p) => [p.type, p.value]),
    );
    if (
      `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}` ===
      value
    )
      matches.push(date.toISOString());
  }
  if (matches.length !== 1)
    throw new Error(i18n.t("ui.cinema.thisVenueLocalTimeIs"));
  return matches[0];
}

export function screeningInput(cinema: CinemaDetails = {}): CinemaForm {
  const {
    movieTitle = "",
    auditorium = "",
    venueAddress = "",
    timezone = "Africa/Nairobi",
    capacity = "",
    seating = null,
  } = cinema;
  const input: CinemaForm = {
    movieTitle,
    auditorium,
    venueAddress,
    timezone,
    capacity: seating ? seatingCapacity(seating) : capacity,
    seating: seating
      ? { rows: seating.rows, seatsPerRow: seating.seatsPerRow }
      : null,
    startsAt: "",
    endsAt: "",
    salesCloseAt: "",
    admissionOpensAt: "",
    admissionClosesAt: "",
  };
  for (const key of timeFields) {
    if (!cinema[key]) {
      input[key] = "";
      continue;
    }
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat("en-CA", {
        timeZone: timezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      })
        .formatToParts(new Date(cinema[key]))
        .map((p) => [p.type, p.value]),
    );
    input[key] =
      `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
  }
  return input;
}

export function screeningPayload(input: CinemaForm) {
  const { seating: seatingInput, ...rest } = input;
  const seating = seatingInput ? seatingFromInput(seatingInput) : null;
  // General-admission screenings send no `seating` key at all.
  const result = {
    ...rest,
    ...(seating ? { seating } : {}),
    capacity: seating ? seatingCapacity(seating) : Number(input.capacity),
  };
  for (const key of timeFields)
    result[key] = screeningInstant(input[key], input.timezone);
  if (
    !String(result.movieTitle).trim() ||
    !String(result.auditorium).trim() ||
    !String(result.venueAddress).trim() ||
    !Number.isInteger(result.capacity) ||
    result.capacity < 1
  )
    throw new Error(i18n.t("ui.cinema.enterTheMovieTitleAuditorium"));
  if (!(
    result.startsAt < result.endsAt &&
    result.salesCloseAt <= result.startsAt &&
    result.admissionOpensAt <= result.startsAt &&
    result.admissionClosesAt >= result.startsAt &&
    result.admissionClosesAt <= result.endsAt
  ))
    throw new Error(i18n.t("ui.cinema.checkTheScreeningSalesAnd"));
  return result;
}
