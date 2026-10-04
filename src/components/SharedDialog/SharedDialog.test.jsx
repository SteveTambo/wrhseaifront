// @ts-nocheck
import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SharedDialog from "./SharedDialog";

describe("SharedDialog", () => {
  it("traps keyboard focus and dismisses on Escape", async () => {
    const user = userEvent.setup();
    const close = vi.fn();
    render(
      <SharedDialog open onClose={close} aria-label="Confirm">
        <button>First</button>
        <button>Last</button>
      </SharedDialog>,
    );
    await user.click(screen.getByRole("button", { name: "Last" }));
    await user.tab();
    expect(screen.getByRole("button", { name: "First" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("blocks Escape while busy and restores focus after closing", async () => {
    const user = userEvent.setup();
    const close = vi.fn();
    const view = (open) => (
      <>
        <button>Trigger</button>
        <SharedDialog open={open} busy onClose={close} aria-label="Saving">
          <button>Inside</button>
        </SharedDialog>
      </>
    );
    const { rerender } = render(view(false));
    await user.click(screen.getByRole("button", { name: "Trigger" }));
    rerender(view(true));
    await user.keyboard("{Escape}");
    expect(close).not.toHaveBeenCalled();
    rerender(view(false));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Trigger" })).toHaveFocus(),
    );
  });
  it("keeps a caller's PaperProps class on the dialog paper", () => {
    render(
      <SharedDialog
        open
        onClose={() => {}}
        aria-label="Styled"
        PaperProps={{ className: "customPaper" }}
      >
        <button>Inside</button>
      </SharedDialog>,
    );
    expect(screen.getByRole("dialog", { name: "Styled" })).toHaveClass(
      "customPaper",
    );
  });
});
