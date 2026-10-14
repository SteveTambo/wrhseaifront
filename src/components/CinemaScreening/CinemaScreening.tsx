import React from "react";
import { screeningLabel } from "../../lib/cinema";
import type { CinemaDetails } from "../../lib/cinema";
import "./CinemaScreening.scss";

export default function CinemaScreening({
  cinema,
  compact = false,
}: {
  cinema?: CinemaDetails | null;
  compact?: boolean;
}) {
  if (!cinema) return null;
  return (
    <div className="cinemaScreening">
      {!compact && <strong>{cinema.movieTitle}</strong>}
      <p>
        {screeningLabel(cinema)} · {cinema.timezone}
      </p>
      <p>
        {cinema.auditorium}
        {!compact && ` · ${cinema.venueAddress}`}
      </p>
      {!compact && (
        <p>
          {cinema.seating ? "Reserved seating" : "General admission"}. Snacks
          and drinks are purchased separately.
        </p>
      )}
    </div>
  );
}
