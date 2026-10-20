import React, { useEffect, useState } from "react";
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
  // The screening time is formatted in the reader's locale, which the server
  // can't know. Render it in a fixed locale first so the server HTML and the
  // first client render match, then switch to the reader's own after mount.
  const [localized, setLocalized] = useState(false);
  useEffect(() => setLocalized(true), []);
  if (!cinema) return null;
  return (
    <div className="cinemaScreening">
      {!compact && <strong>{cinema.movieTitle}</strong>}
      <p>
        {screeningLabel(cinema, localized ? undefined : "en-US")} ·{" "}
        {cinema.timezone}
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
