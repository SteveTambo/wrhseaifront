// @ts-nocheck
import React, { useState } from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CinemaScreeningFields from "./CinemaScreeningFields";
import { screeningInput } from "../../lib/cinema";

describe("CinemaScreeningFields", () => {
  it("fills the screening end and default admission window from start and duration", async () => {
    const user = userEvent.setup();
    function Harness() {
      const [value, setValue] = useState(() => screeningInput());
      return (
        <CinemaScreeningFields
          value={value}
          onChange={setValue}
          readOnly={false}
        />
      );
    }
    render(<Harness />);

    await user.type(
      screen.getByLabelText(/screening starts/i),
      "2026-10-14T19:00",
    );
    expect(screen.getByLabelText(/screening ends/i)).toHaveValue(
      "2026-10-14T21:00",
    );
    expect(screen.getByLabelText(/ticket sales close/i)).toHaveValue(
      "2026-10-14T19:00",
    );
    expect(screen.getByLabelText(/admission opens/i)).toHaveValue(
      "2026-10-14T18:30",
    );
    expect(screen.getByLabelText(/admission closes/i)).toHaveValue(
      "2026-10-14T19:00",
    );
    expect(screen.getByLabelText(/duration/i)).toHaveValue(120);
  });
});
