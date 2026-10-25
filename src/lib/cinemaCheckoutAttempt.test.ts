import { describe, expect, it } from "vitest";

describe("readCinemaCheckoutAttemptFor", () => {
  it("blocks only cinema carts when the saved attempt is unreadable", async () => {
    const { readCinemaCheckoutAttemptFor, CinemaCheckoutRecoveryError } =
      await import("./cinemaCheckoutAttempt");
    localStorage.setItem("wrhse.cinema.checkout", "{not json");
    expect(readCinemaCheckoutAttemptFor(false)).toBeNull();
    expect(() => readCinemaCheckoutAttemptFor(true)).toThrow(
      CinemaCheckoutRecoveryError,
    );
    localStorage.removeItem("wrhse.cinema.checkout");
  });
});
