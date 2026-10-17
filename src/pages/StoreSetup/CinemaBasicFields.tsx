import type { CinemaForm } from "../../lib/cinema";
import { addScreeningMinutes } from "./cinemaScreeningTime";

export default function CinemaBasicFields({
  value,
  onChange,
  readOnly,
  duration,
  onDurationChange,
}: {
  value: CinemaForm;
  onChange: (value: CinemaForm) => void;
  readOnly: boolean;
  duration: string;
  onDurationChange: (duration: string) => void;
}) {
  return (
    <>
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
          onChange={(event) =>
            onChange({ ...value, movieTitle: event.target.value })
          }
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
          onChange={(event) =>
            onChange({ ...value, auditorium: event.target.value })
          }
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
          onChange={(event) =>
            onChange({ ...value, venueAddress: event.target.value })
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
          onChange={(event) => {
            const startsAt = event.target.value;
            onChange({
              ...value,
              startsAt,
              endsAt: addScreeningMinutes(startsAt, Number(duration)),
              salesCloseAt: startsAt,
              admissionOpensAt: addScreeningMinutes(startsAt, -30),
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
          onChange={(event) => {
            const nextDuration = event.target.value;
            onDurationChange(nextDuration);
            onChange({
              ...value,
              endsAt: addScreeningMinutes(value.startsAt, Number(nextDuration)),
            });
          }}
        />
      </div>
    </>
  );
}
