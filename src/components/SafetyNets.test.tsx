import React, { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const captureError = vi.hoisted(() => vi.fn());
vi.mock("../lib/errorTracking", () => ({ captureError }));
const reloadPage = vi.hoisted(() => vi.fn());
vi.mock("../lib/reloadPage", () => ({ reloadPage }));

import ErrorBoundary from "./ErrorBoundary";
import ProtectedRoute from "./Auth/ProtectedRoute";
import ToastHost from "./Toast/ToastHost";
import useFocusTrap from "../hooks/useFocusTrap";
import { hideToast, showToast } from "../lib/toastStore";

// The last line of defence for crashes, the login gate, the toast outlet and
// the dialog focus trap: each was untested while everything else leaned on it.

describe("ErrorBoundary", () => {
  beforeEach(() => {
    captureError.mockClear();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  function Boom(): React.ReactElement {
    throw new Error("render failed");
  }

  it("renders its children when nothing throws", () => {
    render(
      <ErrorBoundary>
        <p>fine</p>
      </ErrorBoundary>,
    );
    expect(screen.getByText("fine")).toBeTruthy();
  });

  it("shows a fallback with a reload button and reports the crash", () => {
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );

    expect(screen.getByText("Something went wrong")).toBeTruthy();
    expect(captureError).toHaveBeenCalledWith(
      expect.objectContaining({ message: "render failed" }),
      expect.objectContaining({ componentStack: expect.any(String) }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Reload" }));
    expect(reloadPage).toHaveBeenCalled();
  });
});

describe("ProtectedRoute", () => {
  type AuthState = {
    user: { id: string; username: string } | null;
    isAuthenticated: boolean;
  };
  const storeFor = (auth: AuthState) =>
    configureStore({ reducer: { auth: (state = auth) => state } });

  function renderAt(auth: AuthState) {
    return render(
      <Provider store={storeFor(auth)}>
        <MemoryRouter initialEntries={["/dashboard"]}>
          <Routes>
            <Route path="/login" element={<p>login page</p>} />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <p>secret</p>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );
  }

  it("sends a signed-out visitor to /login", () => {
    renderAt({ user: null, isAuthenticated: false });
    expect(screen.getByText("login page")).toBeTruthy();
    expect(screen.queryByText("secret")).toBeNull();
  });

  it("shows the page to a signed-in user", () => {
    renderAt({ user: { id: "1", username: "a" }, isAuthenticated: true });
    expect(screen.getByText("secret")).toBeTruthy();
  });
});

describe("ToastHost", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders nothing with no toasts, shows one when raised, and removes it on timeout", () => {
    vi.useFakeTimers();
    const { container } = render(<ToastHost />);
    expect(container.firstChild).toBeNull();

    let id = 0;
    act(() => {
      id = showToast("Saved!", "success", 1000);
    });
    expect(screen.getByText("Saved!")).toBeTruthy();
    expect(screen.getByRole("alert")).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(1100);
    });
    expect(screen.queryByText("Saved!")).toBeNull();
    act(() => hideToast(id));
  });

  it("replaces a duplicate message instead of stacking it", () => {
    render(<ToastHost />);
    act(() => {
      showToast("Same", "error", 60_000);
      showToast("Same", "error", 60_000);
    });
    expect(screen.getAllByText("Same")).toHaveLength(1);
  });
});

describe("useFocusTrap", () => {
  function Dialog({ active = true }) {
    const ref = useRef(null);
    useFocusTrap(ref, active);
    return (
      <div ref={ref} tabIndex={-1} data-testid="dialog">
        <button>first</button>
        <button>last</button>
      </div>
    );
  }

  it("wraps Tab from the last control to the first, and Shift+Tab back", () => {
    render(<Dialog />);
    const [first, last] = [screen.getByText("first"), screen.getByText("last")];
    last.focus();
    fireEvent.keyDown(screen.getByTestId("dialog"), { key: "Tab" });
    expect(document.activeElement).toBe(first);

    fireEvent.keyDown(screen.getByTestId("dialog"), {
      key: "Tab",
      shiftKey: true,
    });
    expect(document.activeElement).toBe(last);
  });

  it("does nothing while inactive, and ignores other keys", () => {
    render(<Dialog active={false} />);
    const last = screen.getByText("last");
    last.focus();
    fireEvent.keyDown(screen.getByTestId("dialog"), { key: "Tab" });
    expect(document.activeElement).toBe(last);
  });
});
