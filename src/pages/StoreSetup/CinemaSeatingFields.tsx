import {
  CINEMA_SEATING_ENABLED,
  MAX_SEAT_ROWS,
  MAX_SEATS_PER_ROW,
  isValidSeating,
  seatingCapacity,
} from "../../lib/cinemaSeats";
import type { CinemaForm } from "../../lib/cinema";

function SeatDimensionField({
  value,
  onChange,
  readOnly,
  field,
  label,
  max,
}: {
  value: CinemaForm;
  onChange: (value: CinemaForm) => void;
  readOnly: boolean;
  field: "rows" | "seatsPerRow";
  label: string;
  max: number;
}) {
  const seating = value.seating;
  return (
    <div className="item">
      <label htmlFor={`cinema-${field}`}>
        {label} <span className="required">*</span>
      </label>
      <input
        id={`cinema-${field}`}
        type="number"
        value={seating?.[field] ?? ""}
        required
        readOnly={readOnly}
        min={1}
        max={max}
        onChange={(event) =>
          onChange({
            ...value,
            seating: {
              rows: seating?.rows ?? "",
              seatsPerRow: seating?.seatsPerRow ?? "",
              [field]: event.target.value,
            },
          })
        }
      />
    </div>
  );
}

export default function CinemaSeatingFields({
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
  const seatedCapacity =
    grid && isValidSeating(grid) ? seatingCapacity(grid) : "";
  const canChooseSeating = !readOnly && CINEMA_SEATING_ENABLED;

  return (
    <>
      {canChooseSeating && (
        <div className="item">
          <label htmlFor="cinema-seated">
            <input
              id="cinema-seated"
              type="checkbox"
              checked={Boolean(seating)}
              onChange={(event) =>
                onChange({
                  ...value,
                  seating: event.target.checked
                    ? { rows: "", seatsPerRow: "" }
                    : null,
                  capacity: "",
                })
              }
            />{" "}
            Reserved seating (buyers pick their seats)
          </label>
        </div>
      )}
      {seating ? (
        <>
          <SeatDimensionField
            value={value}
            onChange={onChange}
            readOnly={readOnly}
            field="rows"
            label={`Rows (up to ${MAX_SEAT_ROWS})`}
            max={MAX_SEAT_ROWS}
          />
          <SeatDimensionField
            value={value}
            onChange={onChange}
            readOnly={readOnly}
            field="seatsPerRow"
            label="Seats per row"
            max={MAX_SEATS_PER_ROW}
          />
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
            onChange={(event) =>
              onChange({ ...value, capacity: event.target.value })
            }
          />
        </div>
      )}
    </>
  );
}
