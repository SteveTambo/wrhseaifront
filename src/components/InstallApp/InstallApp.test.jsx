import React from "react";
import { expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import InstallApp from "./InstallApp";

vi.mock("../../lib/installApp", () => ({
  promptInstall: vi.fn(),
  useCanPromptInstall: () => false,
  useInstallPlatform: () => ({
    ios: true,
    installed: false,
    browser: "safari",
  }),
}));

it("opens iOS instructions as a dialog and returns focus to the launcher", async () => {
  const user = userEvent.setup();
  render(<InstallApp />);
  const launcher = screen.getByRole("button", { name: "Add to Home Screen" });
  await user.click(launcher);
  expect(
    screen.getByRole("dialog", { name: "Add WRHSE to your home screen" }),
  ).toBeInTheDocument();
  await user.keyboard("{Escape}");
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(launcher).toHaveFocus();
});
