import React from "react";
import type { CinemaForm } from "../../lib/cinema";
import {
  CINEMA_SEATING_ENABLED,
  MAX_SEAT_ROWS,
  MAX_SEATS_PER_ROW,
  seatingCapacity,
  isValidSeating,
} from "../../lib/cinemaSeats";

const fields: Array<[keyof CinemaForm, string, string]> = [
  ["movieTitle", "Movie title", "text"],
  ["auditorium", "Auditorium / screen", "text"],
  ["venueAddress", "Cinema address", "text"],
  ["timezone", "Venue timezone (e.g. Africa/Nairobi)", "text"],
  ["startsAt", "Screening starts", "datetime-local"],
  ["endsAt", "Screening ends", "datetime-local"],
  ["salesCloseAt", "Ticket sales close", "datetime-local"],
  ["admissionOpensAt", "Admission opens", "datetime-local"],
  ["admissionClosesAt", "Admission closes", "datetime-local"],
];

export default function CinemaScreeningFields({
  value,
  onChange,
  readOnly,
}: {
  value: CinemaForm;
  onChange: (value: CinemaForm) => void;
  readOnly: boolean;
}) {
  const seating = value.seating;
  const grid = seating && {
    rows: Number(seating.rows),
    seatsPerRow: Number(seating.seatsPerRow),
  };
  // Sold either as numbered seats or as general admission, fixed at publication.
  const canChooseSeating = !readOnly && CINEMA_SEATING_ENABLED;
  const seatedCapacity =
    grid && isValidSeating(grid) ? seatingCapacity(grid) : "";
  const setSeated = (seated: boolean) =>
    onChange({
      ...value,
      seating: seated ? { rows: "", seatsPerRow: "" } : null,
      capacity: "",
    });
  const seatingInput = (
    key: "rows" | "seatsPerRow",
    label: string,
    max: number,
  ) => (
    <div className="item" key={key}>
      <label htmlFor={`cinema-${key}`}>
        {label} <span className="required">*</span>
      </label>
      <input
        id={`cinema-${key}`}
        type="number"
        value={seating?.[key] ?? ""}
        required
        readOnly={readOnly}
        min={1}
        max={max}
        onChange={(e) =>
          onChange({
            ...value,
            seating: {
              rows: seating?.rows ?? "",
              seatsPerRow: seating?.seatsPerRow ?? "",
              [key]: e.target.value,
            },
          })
        }
      />
    </div>
  );

  return (
    <section className="formSection" aria-label="Cinema screening">
      <h2>Cinema screening</h2>
      <p>
        One listing per screening. Times use the venue timezone. Capacity and
        screening details are fixed after publication.
      </p>
      <div className="formSection__grid">
        {canChooseSeating && (
          <div className="item">
            <label htmlFor="cinema-seated">
              <input
                id="cinema-seated"
                type="checkbox"
                checked={Boolean(seating)}
                onChange={(e) => setSeated(e.target.checked)}
              />{" "}
              Reserved seating (buyers pick their seats)
            </label>
          </div>
        )}
        {seating ? (
          <>
            {seatingInput(
              "rows",
              `Rows (up to ${MAX_SEAT_ROWS})`,
              MAX_SEAT_ROWS,
            )}
            {seatingInput("seatsPerRow", "Seats per row", MAX_SEATS_PER_ROW)}
            <div className="item">
              <label htmlFor="cinema-capacity">Capacity (rows x seats)</label>
              <input
                id="cinema-capacity"
                type="number"
                value={seatedCapacity}
                readOnly
              />
            </div>
          </>
        ) : (
          <div className="item">
            <label htmlFor="cinema-capacity">
              General admission capacity <span className="required">*</span>
            </label>
            <input
              id="cinema-capacity"
              type="number"
              value={value.capacity}
              required
              readOnly={readOnly}
              min={1}
              max={100000}
              onChange={(e) => onChange({ ...value, capacity: e.target.value })}
            />
          </div>
        )}
        {fields.map(([key, label, type]) => (
          <div className="item" key={key}>
            <label htmlFor={`cinema-${key}`}>
              {label} <span className="required">*</span>
            </label>
            <input
              id={`cinema-${key}`}
              type={type}
              value={String(value[key] ?? "")}
              required
              readOnly={readOnly}
              min={type === "number" ? 1 : undefined}
              max={type === "number" ? 100000 : undefined}
              onChange={(e) => onChange({ ...value, [key]: e.target.value })}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
