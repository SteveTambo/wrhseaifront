// Reserved seating for a cinema screening. A screening with a `seating` grid
// sells named seats instead of anonymous admissions; one without it stays
// general admission. The API owns the ledger of sold and held seats, so
// everything here is presentation and input checking, never the authority.

/** Seats a buyer may take in one checkout. */
export const MAX_SEATS_PER_ORDER = 10;
export const MAX_SEAT_ROWS = 26;
export const MAX_SEATS_PER_ROW = 40;

/**
 * Merchant setup of reserved seating on a new screening. Off unless the build
 * sets VITE_CINEMA_SEATING=true, because wrhseapi has to accept `seating` and
 * `seatIds` first. Screenings that already have a seat map are always shown.
 */
export const CINEMA_SEATING_ENABLED =
  import.meta.env.VITE_CINEMA_SEATING === "true";

export type CinemaSeating = { rows: number; seatsPerRow: number };

/** Row 0 is "A", row 25 is "Z". */
export const rowLabel = (row: number) => String.fromCharCode(65 + row);

/** "A1" is the first seat of the first row. Seats are numbered from 1. */
export const seatId = (row: number, seat: number) =>
  `${rowLabel(row)}${seat + 1}`;

const SEAT_ID = /^([A-Z])([1-9]\d?)$/;

export function isValidSeating(value: unknown): value is CinemaSeating {
  if (!value || typeof value !== "object") return false;
  const { rows, seatsPerRow } = value as Record<string, unknown>;
  return (
    Number.isInteger(rows) &&
    Number.isInteger(seatsPerRow) &&
    (rows as number) >= 1 &&
    (rows as number) <= MAX_SEAT_ROWS &&
    (seatsPerRow as number) >= 1 &&
    (seatsPerRow as number) <= MAX_SEATS_PER_ROW
  );
}

export const seatingCapacity = (seating: CinemaSeating) =>
  seating.rows * seating.seatsPerRow;

/** Whether `id` names a seat that exists in this grid. */
export function seatExists(seating: CinemaSeating, id: string) {
  const match = SEAT_ID.exec(id);
  if (!match) return false;
  return (
    match[1].charCodeAt(0) - 65 < seating.rows &&
    Number(match[2]) <= seating.seatsPerRow
  );
}

const parts = (id: string): [string, number] => {
  const match = SEAT_ID.exec(id);
  return match ? [match[1], Number(match[2])] : [id, 0];
};

/** Natural order: by row, then by seat number. */
export const compareSeats = (a: string, b: string) => {
  const [rowA, numA] = parts(a);
  const [rowB, numB] = parts(b);
  return rowA === rowB ? numA - numB : rowA < rowB ? -1 : 1;
};

/** "A4, A5, B1" */
export const seatsLabel = (ids: readonly string[] = []) =>
  [...ids].sort(compareSeats).join(", ");

/**
 * What the merchant typed becomes a grid, or the reason it can't. Capacity is
 * the number of seats, so it is never typed separately for a seated screening.
 */
export function seatingFromInput(input: {
  rows: number | string;
  seatsPerRow: number | string;
}): CinemaSeating {
  const seating = {
    rows: Number(input.rows),
    seatsPerRow: Number(input.seatsPerRow),
  };
  if (!isValidSeating(seating))
    throw new Error(
      `Enter whole numbers of rows (1-${MAX_SEAT_ROWS}) and seats per row (1-${MAX_SEATS_PER_ROW}).`,
    );
  return seating;
}

/** A saved cart's seat ids, kept only if they are well-formed and unique. */
export function sanitizeSeatIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(
      value.filter(
        (id): id is string => typeof id === "string" && SEAT_ID.test(id),
      ),
    ),
  ].slice(0, MAX_SEATS_PER_ORDER);
}
