import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import RouteError from "./RouteError";

const captureError = vi.hoisted(() => vi.fn());
vi.mock("../../lib/errorTracking", () => ({ captureError }));

/**
 * Renders RouteError as the error element of a route that failed with
 * `error`. The error is supplied as hydration data rather than thrown from a
 * loader: running a loader builds a Request, and on Node 24 undici rejects
 * jsdom's AbortSignal, so a loader-based test only passed on Node 22.
 */
function renderWithError(/** @type {unknown} */ error) {
  const router = createMemoryRouter(
    [
      {
        path: "/",
        element: <p>Home</p>,
      },
      {
        id: "broken",
        path: "/broken",
        element: <p>never</p>,
        errorElement: <RouteError />,
      },
      { path: "*", element: <RouteError /> },
    ],
    {
      initialEntries: [error === undefined ? "/missing" : "/broken"],
      ...(error === undefined
        ? {}
        : { hydrationData: { errors: { broken: error } } }),
    },
  );
  return render(<RouterProvider router={router} />);
}

afterEach(() => {
  captureError.mockClear();
  vi.restoreAllMocks();
});

describe("RouteError", () => {
  it("treats an unmatched URL as not found and does not report it", async () => {
    renderWithError(undefined);
    expect(
      await screen.findByText("That page doesn't exist"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reload" })).toBeNull();
    expect(captureError).not.toHaveBeenCalled();
  });

  it("treats a thrown 404 response as not found", async () => {
    renderWithError(new Response("", { status: 404 }));
    expect(
      await screen.findByText("That page doesn't exist"),
    ).toBeInTheDocument();
    expect(captureError).not.toHaveBeenCalled();
  });

  it("explains a failed chunk load without reporting it", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderWithError(
      new TypeError("Failed to fetch dynamically imported module: /a.js"),
    );
    expect(
      await screen.findByText("Couldn't finish loading"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/usually a connection problem/),
    ).toBeInTheDocument();
    expect(captureError).not.toHaveBeenCalled();
  });

  it("reports a real crash and offers a reload and a way home", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const reload = vi.fn();
    const originalLocation = window.location;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, reload },
    });
    try {
      const crash = new Error("boom");
      renderWithError(crash);
      expect(
        await screen.findByText("Something went wrong"),
      ).toBeInTheDocument();
      expect(captureError).toHaveBeenCalledWith(crash);

      fireEvent.click(screen.getByRole("button", { name: "Reload" }));
      expect(reload).toHaveBeenCalled();

      // Checked by its target rather than clicked: a data-router navigation
      // builds a Request, which hits the same Node 24 AbortSignal problem.
      expect(
        screen.getByRole("link", { name: "Back to the marketplace" }),
      ).toHaveAttribute("href", "/");
    } finally {
      Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
      });
    }
  });
});
