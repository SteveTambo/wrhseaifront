import React from "react";
import { useTranslation } from "../../i18n";
import {
  MAX_SEATS_PER_ORDER,
  rowLabel,
  seatId,
  seatsLabel,
} from "../../lib/cinemaSeats";
import type { CinemaSeating } from "../../lib/cinemaSeats";
import "./SeatPicker.scss";

/**
 * Seat map for a reserved-seating screening. Controlled: the parent owns the
 * selection. Seats already sold or held (`taken`) can't be picked; the API
 * still decides at checkout, since someone else may take a seat meanwhile.
 */
export default function SeatPicker({
  seating,
  taken = [],
  selected,
  onChange,
  max = MAX_SEATS_PER_ORDER,
}: {
  seating: CinemaSeating;
  taken?: readonly string[];
  selected: readonly string[];
  onChange: (seatIds: string[]) => void;
  max?: number;
}) {
  const { t } = useTranslation();
  const takenSet = React.useMemo(() => new Set(taken), [taken]);
  const selectedSet = React.useMemo(() => new Set(selected), [selected]);

  const toggle = (id: string) => {
    if (selectedSet.has(id)) onChange(selected.filter((s) => s !== id));
    else if (selected.length < max) onChange([...selected, id]);
  };

  return (
    <div className="seatPicker">
      <div className="seatPickerScreen" aria-hidden="true">
        {t("seats.screen")}
      </div>
      <div className="seatPickerScroller">
        <div
          className="seatPickerGrid"
          role="group"
          aria-label={t("seats.choose")}
          style={{ "--seat-cols": seating.seatsPerRow } as React.CSSProperties}
        >
          {Array.from({ length: seating.rows }, (_, row) => (
            <React.Fragment key={row}>
              <span className="seatPickerRow" aria-hidden="true">
                {rowLabel(row)}
              </span>
              {Array.from({ length: seating.seatsPerRow }, (_, seat) => {
                const id = seatId(row, seat);
                const isTaken = takenSet.has(id);
                const isSelected = selectedSet.has(id);
                return (
                  <button
                    type="button"
                    key={id}
                    className={`seat${isSelected ? " seat--selected" : ""}`}
                    aria-pressed={isSelected}
                    aria-label={t(
                      isTaken ? "seats.seatTaken" : "seats.seatLabel",
                      { id },
                    )}
                    disabled={
                      isTaken || (!isSelected && selected.length >= max)
                    }
                    onClick={() => toggle(id)}
                  >
                    {seat + 1}
                  </button>
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </div>
      <div className="seatPickerLegend" aria-hidden="true">
        <span className="seat seat--legend" /> {t("seats.available")}
        <span className="seat seat--legend seat--selected" /> {t("seats.yours")}
        <span className="seat seat--legend seat--taken" /> {t("seats.taken")}
      </div>
      <p className="seatPickerSummary" aria-live="polite">
        {selected.length
          ? t("seats.selected", {
              count: selected.length,
              seats: seatsLabel(selected),
            })
          : t("seats.pickUpTo", { max })}
      </p>
    </div>
  );
}
