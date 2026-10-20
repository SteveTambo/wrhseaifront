import { render, screen, act } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

const persist = vi.hoisted(() => ({
  bootstrapped: false,
  listeners: new Set(),
}));
vi.mock("../../redux/store", () => ({
  persistor: {
    getState: () => ({ bootstrapped: persist.bootstrapped }),
    subscribe: (/** @type {() => void} */ listener) => {
      persist.listeners.add(listener);
      return () => persist.listeners.delete(listener);
    },
  },
}));

import ProtectedRoute from "./ProtectedRoute";

/** @param {unknown} user */
function renderAt(user) {
  const store = configureStore({
    reducer: { auth: (state = { user }) => state },
  });
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={["/secret"]}>
        <Routes>
          <Route path="/login" element={<p>login page</p>} />
          <Route
            path="/secret"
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

describe("ProtectedRoute while the saved session restores", () => {
  it("shows a skeleton, not a blank page or the login redirect, until bootstrapped", () => {
    persist.bootstrapped = false;
    renderAt({ id: "1" });
    expect(screen.getByRole("status")).toBeTruthy();
    expect(screen.queryByText("secret")).toBeNull();
    expect(screen.queryByText("login page")).toBeNull();

    act(() => {
      persist.bootstrapped = true;
      persist.listeners.forEach((listener) => listener());
    });
    expect(screen.getByText("secret")).toBeTruthy();
  });

  it("renders the page on the very first render once already bootstrapped", () => {
    persist.bootstrapped = true;
    const { container } = renderAt({ id: "1" });
    expect(container.textContent).toBe("secret");
  });

  it("redirects a signed-out visitor only after bootstrap", () => {
    persist.bootstrapped = true;
    renderAt(null);
    expect(screen.getByText("login page")).toBeTruthy();
  });
});
