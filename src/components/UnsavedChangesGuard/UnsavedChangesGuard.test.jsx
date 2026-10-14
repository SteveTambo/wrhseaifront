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
  it("asks in the app's own dialog before leaving a form with unsaved changes, and stays when asked to", async () => {
    const confirm = vi.spyOn(window, "confirm");
    const router = renderForm(true);
    await userEvent.click(screen.getByText("Leave"));

    const dialog = await screen.findByRole("dialog", {
      name: "Leave this page?",
    });
    expect(dialog).toHaveTextContent("unsaved changes");
    await userEvent.click(screen.getByRole("button", { name: "Keep editing" }));

    expect(router.state.location.pathname).toBe("/form");
    expect(confirm, "never the browser's own confirm()").not.toHaveBeenCalled();
  });

  it("leaves when the visitor chooses to", async () => {
    renderForm(true);
    await userEvent.click(screen.getByText("Leave"));
    await userEvent.click(
      await screen.findByRole("button", { name: "Leave page" }),
    );

    expect(await screen.findByText("Elsewhere")).toBeInTheDocument();
  });

  it("never asks when nothing has changed", async () => {
    renderForm(false);
    await userEvent.click(screen.getByText("Leave"));

    expect(await screen.findByText("Elsewhere")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("lets a change of query string through, since the form stays open", async () => {
    const router = renderForm(true);
    await userEvent.click(screen.getByText("Other tab"));

    expect(router.state.location.search).toBe("?tab=2");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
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
