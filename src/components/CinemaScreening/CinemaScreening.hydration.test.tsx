// @vitest-environment jsdom
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import CinemaScreening from "./CinemaScreening";
import type { CinemaDetails } from "../../lib/cinema";

const cinema = {
  movieTitle: "Film",
  startsAt: "2026-11-05T18:30:00.000Z",
  timezone: "Africa/Nairobi",
  auditorium: "Hall 1",
  venueAddress: "Moi Ave",
  seating: null,
} as unknown as CinemaDetails;

describe("CinemaScreening hydration", () => {
  afterEach(() => vi.restoreAllMocks());

  it("matches the server markup even when the browser locale differs, then localizes", async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    const html = renderToString(<CinemaScreening cinema={cinema} />);

    const Real = Intl.DateTimeFormat;
    // The browser's own locale is day-first; the server's is not.
    vi.spyOn(Intl, "DateTimeFormat").mockImplementation(function (
      locale?: string,
      options?: Intl.DateTimeFormatOptions,
    ) {
      return new Real(locale === undefined ? "en-GB" : locale, options);
    } as never);

    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const container = document.createElement("div");
    container.innerHTML = html;
    document.body.appendChild(container);
    const before = container.textContent;
    await act(async () => {
      hydrateRoot(container, <CinemaScreening cinema={cinema} />);
    });
    expect(errors).not.toHaveBeenCalled();
    expect(before).toContain("Nov 5, 2026");
    expect(container.textContent).toContain("5 Nov 2026");
    container.remove();
  });
});
