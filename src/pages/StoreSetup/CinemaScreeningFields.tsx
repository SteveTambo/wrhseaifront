import React from "react";
import type { CinemaForm } from "../../lib/cinema";

const fields: Array<[keyof CinemaForm, string, string]> = [
  ["movieTitle", "Movie title", "text"],
  ["auditorium", "Auditorium / screen", "text"],
  ["venueAddress", "Cinema address", "text"],
  ["timezone", "Venue timezone (e.g. Africa/Nairobi)", "text"],
  ["capacity", "General admission capacity", "number"],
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
  return (
    <section className="formSection" aria-label="Cinema screening">
      <h2>Cinema screening</h2>
      <p>
        One listing per screening. Times use the venue timezone. Capacity and
        screening details are fixed after publication.
      </p>
      <div className="formSection__grid">
        {fields.map(([key, label, type]) => (
          <div className="item" key={key}>
            <label htmlFor={`cinema-${key}`}>
              {label} <span className="required">*</span>
            </label>
            <input
              id={`cinema-${key}`}
              type={type}
              value={value[key]}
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
