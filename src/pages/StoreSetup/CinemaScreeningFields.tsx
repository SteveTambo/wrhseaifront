import React from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import type { CinemaForm } from "../../lib/cinema";
import CinemaSeatingFields from "./CinemaSeatingFields";
import CinemaAdvancedTimingFields from "./CinemaAdvancedTimingFields";
import CinemaBasicFields from "./CinemaBasicFields";
import { localScreeningMinute } from "./cinemaScreeningTime";

export default function CinemaScreeningFields({
  value,
  onChange,
  readOnly,
}: {
  value: CinemaForm;
  onChange: (value: CinemaForm) => void;
  readOnly: boolean;
}) {
  const { t } = useTranslation();
  const [duration, setDuration] = React.useState(() => {
    if (!value.startsAt || !value.endsAt) return "120";
    const minutes =
      localScreeningMinute(value.endsAt) - localScreeningMinute(value.startsAt);
    return minutes > 0 ? String(minutes) : "120";
  });
  return (
    <section
      className="formSection"
      aria-label={t("merchant.cinemaScreeningFields.cinemaScreening")}
    >
      <h2>{t("merchant.cinemaScreeningFields.cinemaScreening")}</h2>
      <p>{t("merchant.cinemaScreeningFields.addTheMovieVenueStart")}</p>
      <div className="formSection__grid">
        <CinemaBasicFields
          value={value}
          onChange={onChange}
          readOnly={readOnly}
          duration={duration}
          onDurationChange={setDuration}
        />
        <CinemaSeatingFields
          value={value}
          onChange={onChange}
          readOnly={readOnly}
        />
        <CinemaAdvancedTimingFields
          value={value}
          onChange={onChange}
          readOnly={readOnly}
        />
      </div>
    </section>
  );
}
