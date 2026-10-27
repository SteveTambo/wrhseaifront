import React, { type FormEvent } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TeamMemberOtpDialog, { maskEmail } from "./TeamMemberOtpDialog";

type DialogProps = Parameters<typeof TeamMemberOtpDialog>[0];

function renderDialog(overrides: Partial<DialogProps> = {}) {
  const props: DialogProps = {
    open: true,
    username: "scanner",
    ownerEmail: "owner@example.com",
    code: "",
    onCodeChange: vi.fn(),
    verifying: false,
    sending: false,
    error: null,
    onClose: vi.fn(),
    onSubmit: vi.fn((e: FormEvent) => e.preventDefault()),
    onResend: vi.fn(() => Promise.resolve()),
    ...overrides,
  };
  render(<TeamMemberOtpDialog {...props} />);
  return props;
}

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));

// The countdown re-arms its timer after each render, so step a second at a
// time and let React commit in between.
async function waitOutCooldown() {
  for (let s = 0; s < 30; s += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
  }
}
afterEach(() => vi.useRealTimers());

describe("TeamMemberOtpDialog", () => {
  it("masks the owner's email", () => {
    expect(maskEmail("bryvvn@gmail.com")).toBe("b•••@gmail.com");
    expect(maskEmail(undefined)).toBe("");
    expect(maskEmail("not-an-email")).toBe("");
  });

  it("says where the code went and who is being added", () => {
    renderDialog();
    expect(screen.getByText("o•••@example.com")).toBeInTheDocument();
    expect(screen.getByText("scanner")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Verify and add scanner" }),
    ).toBeDisabled();
  });

  it("keeps digits only, at most six", () => {
    const props = renderDialog();
    fireEvent.change(screen.getByRole("textbox", { name: "6-digit code" }), {
      target: { value: "12a3-4567" },
    });
    expect(props.onCodeChange).toHaveBeenLastCalledWith("123456");
  });

  it("doesn't let the browser cut a spaced-out paste before the digits are kept", () => {
    const props = renderDialog();
    const input = screen.getByRole("textbox", { name: "6-digit code" });
    expect(input).not.toHaveAttribute("maxlength");
    fireEvent.change(input, { target: { value: "1\t2\t3\t4\t5\t6" } });
    expect(props.onCodeChange).toHaveBeenLastCalledWith("123456");
  });

  it("enables verify for a full code and submits", () => {
    const props = renderDialog({ code: "123456" });
    fireEvent.click(
      screen.getByRole("button", { name: "Verify and add scanner" }),
    );
    expect(props.onSubmit).toHaveBeenCalled();
  });

  it("waits 30 seconds before allowing a resend, then confirms it", async () => {
    const props = renderDialog();
    const resend = screen.getByRole("button", { name: /Resend code in 30s/ });
    expect(resend).toBeDisabled();
    await waitOutCooldown();
    fireEvent.click(screen.getByRole("button", { name: "Resend code" }));
    expect(props.onResend).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByText("New code sent. Use the latest one."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Resend code in \d+s/ }),
    ).toBeDisabled();
  });

  it("shows a failed resend inside the dialog", async () => {
    renderDialog({
      onResend: vi.fn(() =>
        Promise.reject({
          response: { data: { message: "Too many attempts." } },
        }),
      ),
    });
    await waitOutCooldown();
    fireEvent.click(screen.getByRole("button", { name: "Resend code" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Too many attempts.",
    );
  });

  it("shows a verification error and locks closing while busy", () => {
    const props = renderDialog({
      error: "That code is wrong.",
      verifying: true,
    });
    expect(screen.getByRole("alert")).toHaveTextContent("That code is wrong.");
    expect(screen.getByRole("button", { name: "Verifying…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(props.onClose).not.toHaveBeenCalled();
  });
});
