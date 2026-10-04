import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Toast from "./Toast";
import { hideToast, showToast } from "../../lib/toastStore";

/** @type {number[]} */
let ids = [];
const show = (/** @type {Parameters<typeof showToast>} */ ...args) => {
  act(() => {
    ids.push(showToast(...args));
  });
};

afterEach(() => {
  act(() => ids.forEach((id) => hideToast(id)));
  ids = [];
  vi.useRealTimers();
});

describe("Toast", () => {
  it("renders nothing until a toast is shown", () => {
    const { container } = render(<Toast />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows each message with its type and dismisses on request", async () => {
    const user = userEvent.setup();
    render(<Toast />);
    show("Saved.", "success");
    show("Could not save.", "error");
    const stack = screen.getByRole("status");
    expect(within(stack).getByText("Saved.").parentElement).toHaveClass(
      "toast--success",
    );
    expect(
      within(stack).getByText("Could not save.").parentElement,
    ).toHaveClass("toast--error");
    await user.click(screen.getAllByRole("button", { name: "Dismiss" })[0]);
    expect(screen.queryByText("Saved.")).toBeNull();
    expect(screen.getByText("Could not save.")).toBeInTheDocument();
  });

  it("replaces a repeated message instead of stacking it", () => {
    render(<Toast />);
    show("Copied.", "info");
    show("Copied.", "info");
    expect(screen.getAllByText("Copied.")).toHaveLength(1);
  });

  it("hides a toast after its duration", () => {
    vi.useFakeTimers();
    render(<Toast />);
    show("Short-lived.", "info", 1000);
    expect(screen.getByText("Short-lived.")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.queryByText("Short-lived.")).toBeNull();
  });
});
