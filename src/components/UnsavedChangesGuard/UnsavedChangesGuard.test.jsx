import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  Link,
  MemoryRouter,
  RouterProvider,
  createMemoryRouter,
} from "react-router-dom";
import UnsavedChangesGuard from "./UnsavedChangesGuard";

/** @param {boolean} dirty */
const renderForm = (dirty) => {
  const router = createMemoryRouter(
    [
      {
        path: "/form",
        element: (
          <>
            <UnsavedChangesGuard dirty={dirty} />
            <Link to="/form?tab=2">Other tab</Link>
            <Link to="/elsewhere">Leave</Link>
          </>
        ),
      },
      { path: "/elsewhere", element: <p>Elsewhere</p> },
    ],
    { initialEntries: ["/form"] },
  );
  render(<RouterProvider router={router} />);
  return router;
};

afterEach(() => vi.restoreAllMocks());

describe("UnsavedChangesGuard", () => {
  it("asks before leaving a form with unsaved changes, and stays when declined", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const router = renderForm(true);
    await userEvent.click(screen.getByText("Leave"));

    expect(confirm).toHaveBeenCalledTimes(1);
    expect(router.state.location.pathname).toBe("/form");
  });

  it("leaves when the visitor accepts", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    renderForm(true);
    await userEvent.click(screen.getByText("Leave"));

    expect(await screen.findByText("Elsewhere")).toBeInTheDocument();
  });

  it("never asks when nothing has changed", async () => {
    const confirm = vi.spyOn(window, "confirm");
    renderForm(false);
    await userEvent.click(screen.getByText("Leave"));

    expect(await screen.findByText("Elsewhere")).toBeInTheDocument();
    expect(confirm).not.toHaveBeenCalled();
  });

  it("lets a change of query string through, since the form stays open", async () => {
    const confirm = vi.spyOn(window, "confirm");
    const router = renderForm(true);
    await userEvent.click(screen.getByText("Other tab"));

    expect(router.state.location.search).toBe("?tab=2");
    expect(confirm).not.toHaveBeenCalled();
  });

  it("warns before the tab is closed only while there are unsaved changes", () => {
    const { rerender } = render(
      <MemoryRouter>
        <UnsavedChangesGuard dirty />
      </MemoryRouter>,
    );
    const dirtyEvent = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(dirtyEvent);
    expect(dirtyEvent.defaultPrevented).toBe(true);

    rerender(
      <MemoryRouter>
        <UnsavedChangesGuard dirty={false} />
      </MemoryRouter>,
    );
    const cleanEvent = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(cleanEvent);
    expect(cleanEvent.defaultPrevented).toBe(false);
  });
});
