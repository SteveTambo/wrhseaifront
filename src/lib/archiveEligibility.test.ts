import { describe, it, expect } from "vitest";
import { archiveBlockedReason } from "./archiveEligibility";

const now = new Date("2026-10-15T12:00:00Z");

describe("archiveBlockedReason", () => {
  it("allows ordinary products", () => {
    expect(archiveBlockedReason({}, now)).toBeNull();
  });

  it("blocks an event until its end day has passed", () => {
    const today = { eventStage: "advance", eventDate: "2026-10-15T00:00:00Z" };
    expect(archiveBlockedReason(today, now)).toMatch(/after it has ended/);
    expect(
      archiveBlockedReason(today, new Date("2026-10-16T00:00:00Z")),
    ).toBeNull();
  });

  it("blocks a screening until it has finished, unless cancelled", () => {
    const live = { status: "SCHEDULED", endsAt: "2026-10-15T14:00:00Z" };
    expect(archiveBlockedReason({ cinemaScreening: live }, now)).toMatch(
      /after it has finished/,
    );
    expect(
      archiveBlockedReason(
        { cinemaScreening: { ...live, endsAt: "2026-10-15T11:00:00Z" } },
        now,
      ),
    ).toBeNull();
    expect(
      archiveBlockedReason(
        { cinemaScreening: { ...live, status: "CANCELLED" } },
        now,
      ),
    ).toBeNull();
  });
});
