import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SeatPicker from "./SeatPicker";

const seating = { rows: 2, seatsPerRow: 3 };

describe("SeatPicker", () => {
  it("selects and deselects seats", async () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <SeatPicker seating={seating} selected={[]} onChange={onChange} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Seat A2" }));
    expect(onChange).toHaveBeenLastCalledWith(["A2"]);
    rerender(
      <SeatPicker seating={seating} selected={["A2"]} onChange={onChange} />,
    );
    expect(screen.getByRole("button", { name: "Seat A2" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.click(screen.getByRole("button", { name: "Seat A2" }));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it("disables taken seats", () => {
    render(
      <SeatPicker
        seating={seating}
        taken={["B1"]}
        selected={[]}
        onChange={() => {}}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Seat B1, taken" }),
    ).toBeDisabled();
  });

  it("stops at the maximum", () => {
    render(
      <SeatPicker
        seating={seating}
        selected={["A1", "A2"]}
        max={2}
        onChange={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: "Seat B3" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Seat A1" })).toBeEnabled();
  });
});
