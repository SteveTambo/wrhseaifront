import { Suspense, lazy } from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import {
  StoreSetupPanelFallback,
  StoreSetupShellFallback,
} from "./StoreSetupFallback";

describe("merchant workspace fallbacks", () => {
  it("keeps the panel frame and reserved height while a tab chunk loads", () => {
    const Pending = lazy(() => new Promise<never>(() => {}));
    render(
      <MemoryRouter initialEntries={["/tab"]}>
        <Routes>
          <Route
            element={
              <div>
                <nav>sidebar</nav>
                <Suspense fallback={<StoreSetupPanelFallback rows={4} />}>
                  <Outlet />
                </Suspense>
              </div>
            }
          >
            <Route path="/tab" element={<Pending />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText("sidebar")).toBeVisible();
    const status = screen.getByRole("status");
    expect(status.closest(".storeSetupPanel")).not.toBeNull();
    expect(status).toHaveStyle({ minHeight: "208px" });
  });

  it("matches the workspace shell while the account checks run", () => {
    const { container } = render(<StoreSetupShellFallback />);
    expect(
      container.querySelector(".storeSetup .storeSetupHeader"),
    ).not.toBeNull();
    expect(container.querySelector(".storeSetupPanel")).not.toBeNull();
  });
});
