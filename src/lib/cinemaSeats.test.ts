import { describe, it, expect } from "vitest";
import {
  compareSeats,
  isValidSeating,
  sanitizeSeatIds,
  seatExists,
  seatId,
  seatingCapacity,
  seatingFromInput,
  seatsLabel,
} from "./cinemaSeats";
import { screeningInput, screeningPayload } from "./cinema";

describe("cinemaSeats", () => {
  it("names seats by row letter and 1-based number", () => {
    expect(seatId(0, 0)).toBe("A1");
    expect(seatId(2, 11)).toBe("C12");
  });

  it("validates grid bounds and capacity", () => {
    expect(isValidSeating({ rows: 8, seatsPerRow: 12 })).toBe(true);
    expect(isValidSeating({ rows: 0, seatsPerRow: 12 })).toBe(false);
    expect(isValidSeating({ rows: 27, seatsPerRow: 12 })).toBe(false);
    expect(isValidSeating({ rows: 2.5, seatsPerRow: 4 })).toBe(false);
    expect(seatingCapacity({ rows: 8, seatsPerRow: 12 })).toBe(96);
  });

  it("checks a seat exists in the grid", () => {
    const grid = { rows: 3, seatsPerRow: 5 };
    expect(seatExists(grid, "C5")).toBe(true);
    expect(seatExists(grid, "D1")).toBe(false);
    expect(seatExists(grid, "A6")).toBe(false);
    expect(seatExists(grid, "A0")).toBe(false);
  });

  it("sorts seats by row then number", () => {
    expect(["B1", "A10", "A2"].sort(compareSeats)).toEqual(["A2", "A10", "B1"]);
    expect(seatsLabel(["B1", "A2"])).toBe("A2, B1");
  });

  it("keeps only well-formed unique seat ids from a saved cart", () => {
    expect(sanitizeSeatIds(["A1", "A1", "bad", 7, "B12"])).toEqual([
      "A1",
      "B12",
    ]);
    expect(sanitizeSeatIds("A1")).toEqual([]);
  });

  it("rejects an unusable grid with a message", () => {
    expect(() => seatingFromInput({ rows: "", seatsPerRow: 5 })).toThrow(
      /rows/,
    );
  });
});

describe("screening payload with seating", () => {
  const base = {
    movieTitle: "Film",
    auditorium: "Screen 1",
    venueAddress: "1 Main St",
    timezone: "Africa/Nairobi",
    startsAt: "2027-01-10T18:00",
    endsAt: "2027-01-10T20:00",
    salesCloseAt: "2027-01-10T17:30",
    admissionOpensAt: "2027-01-10T17:30",
    admissionClosesAt: "2027-01-10T18:30",
  };

  it("derives capacity from the grid and sends the grid", () => {
    const payload = screeningPayload({
      ...screeningInput(),
      ...base,
      capacity: "",
      seating: { rows: "4", seatsPerRow: "10" },
    });
    expect(payload.capacity).toBe(40);
    expect(payload.seating).toEqual({ rows: 4, seatsPerRow: 10 });
  });

  it("sends no seating key for general admission", () => {
    const payload = screeningPayload({
      ...screeningInput(),
      ...base,
      capacity: "50",
    });
    expect(payload.capacity).toBe(50);
    expect("seating" in payload).toBe(false);
  });
});
