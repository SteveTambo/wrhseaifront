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
  ["timezone", "Venue timezone (e.g. Africa/Nairobi)", "text"],
  ["salesCloseAt", "Ticket sales close", "datetime-local"],
  ["admissionOpensAt", "Admission opens", "datetime-local"],
  ["admissionClosesAt", "Admission closes", "datetime-local"],
];

const addMinutes = (value: string, minutes: number) => {
  if (!value) return "";
  const [date, time] = value.split("T");
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const result = new Date(
    Date.UTC(year, month - 1, day, hour, minute + minutes),
  );
  return [
    result.toISOString().slice(0, 10),
    result.toISOString().slice(11, 16),
  ].join("T");
};

const localMinute = (value: string) => {
  const [date, time] = value.split("T");
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  return Date.UTC(year, month - 1, day, hour, minute) / 60000;
};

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
  const [duration, setDuration] = React.useState(() => {
    if (!value.startsAt || !value.endsAt) return "120";
    const minutes = localMinute(value.endsAt) - localMinute(value.startsAt);
    return minutes > 0 ? String(minutes) : "120";
  });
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
        Add the movie, venue, start time and capacity. We’ll set a two-hour
        duration and matching ticket and admission times automatically. You can
        adjust them below if needed.
      </p>
      <div className="formSection__grid">
        <div className="item">
          <label htmlFor="cinema-movieTitle">
            Movie title <span className="required">*</span>
          </label>
          <input
            id="cinema-movieTitle"
            type="text"
            value={value.movieTitle}
            required
            readOnly={readOnly}
            onChange={(e) => onChange({ ...value, movieTitle: e.target.value })}
          />
        </div>
        <div className="item">
          <label htmlFor="cinema-auditorium">
            Auditorium / screen <span className="required">*</span>
          </label>
          <input
            id="cinema-auditorium"
            type="text"
            value={value.auditorium}
            required
            readOnly={readOnly}
            onChange={(e) => onChange({ ...value, auditorium: e.target.value })}
          />
        </div>
        <div className="item">
          <label htmlFor="cinema-venueAddress">
            Cinema address <span className="required">*</span>
          </label>
          <input
            id="cinema-venueAddress"
            type="text"
            value={value.venueAddress}
            required
            readOnly={readOnly}
            onChange={(e) =>
              onChange({ ...value, venueAddress: e.target.value })
            }
          />
        </div>
        <div className="item">
          <label htmlFor="cinema-startsAt">
            Screening starts <span className="required">*</span>
          </label>
          <input
            id="cinema-startsAt"
            type="datetime-local"
            value={value.startsAt}
            required
            readOnly={readOnly}
            onChange={(e) => {
              const startsAt = e.target.value;
              onChange({
                ...value,
                startsAt,
                endsAt: addMinutes(startsAt, Number(duration)),
                salesCloseAt: startsAt,
                admissionOpensAt: addMinutes(startsAt, -30),
                admissionClosesAt: startsAt,
              });
            }}
          />
        </div>
        <div className="item">
          <label htmlFor="cinema-duration">
            Duration (minutes) <span className="required">*</span>
          </label>
          <input
            id="cinema-duration"
            type="number"
            min={1}
            max={720}
            value={duration}
            required
            readOnly={readOnly}
            onChange={(e) => {
              const nextDuration = e.target.value;
              setDuration(nextDuration);
              onChange({
                ...value,
                endsAt: addMinutes(value.startsAt, Number(nextDuration)),
              });
            }}
          />
        </div>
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
        {seating && (
          <>
            {seatingInput(
              "rows",
              `Rows (up to ${MAX_SEAT_ROWS})`,
              MAX_SEAT_ROWS,
            )}
            {seatingInput("seatsPerRow", "Seats per row", MAX_SEATS_PER_ROW)}
          </>
        )}
        {!seating && (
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
        {seating && (
          <div className="item">
            <label htmlFor="cinema-capacity">Capacity (rows x seats)</label>
            <input
              id="cinema-capacity"
              type="number"
              value={seatedCapacity}
              readOnly
            />
          </div>
        )}
        <details className="cinemaAdvancedTiming">
          <summary>Advanced timing and venue timezone</summary>
          <p>
            By default, ticket sales close at screening time, doors open 30
            minutes before, and admission closes at screening time.
          </p>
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
          <div className="item">
            <label htmlFor="cinema-endsAt">Screening ends</label>
            <input
              id="cinema-endsAt"
              type="datetime-local"
              value={value.endsAt}
              readOnly={readOnly}
              onChange={(e) => onChange({ ...value, endsAt: e.target.value })}
            />
          </div>
        </details>
      </div>
    </section>
  );
}
