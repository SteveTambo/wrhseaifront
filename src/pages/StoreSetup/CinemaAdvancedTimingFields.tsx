import type { CinemaForm } from "../../lib/cinema";

const fields = [
  ["timezone", "Venue timezone (e.g. Africa/Nairobi)", "text"],
  ["salesCloseAt", "Ticket sales close", "datetime-local"],
  ["admissionOpensAt", "Admission opens", "datetime-local"],
  ["admissionClosesAt", "Admission closes", "datetime-local"],
] as const satisfies ReadonlyArray<
  readonly [keyof CinemaForm, string, "text" | "datetime-local"]
>;

export default function CinemaAdvancedTimingFields({
  value,
  onChange,
  readOnly,
}: {
  value: CinemaForm;
  onChange: (value: CinemaForm) => void;
  readOnly: boolean;
}) {
  return (
    <details className="cinemaAdvancedTiming">
      <summary>Advanced timing and venue timezone</summary>
      <p>
        By default, ticket sales close at screening time, doors open 30 minutes
        before, and admission closes at screening time.
      </p>
      {fields.map(([key, label, type]) => (
        <div className="item" key={key}>
          <label htmlFor={`cinema-${key}`}>
            {label} <span className="required">*</span>
          </label>
          <input
            id={`cinema-${key}`}
            type={type}
            value={value[key] ?? ""}
            required
            readOnly={readOnly}
            onChange={(event) =>
              onChange({ ...value, [key]: event.target.value })
            }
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
          onChange={(event) =>
            onChange({ ...value, endsAt: event.target.value })
          }
        />
      </div>
    </details>
  );
}
