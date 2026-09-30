// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const sendContactMessage = vi.hoisted(() => vi.fn());
const showToast = vi.hoisted(() => vi.fn());
vi.mock("../../api/contactApi", () => ({ sendContactMessage }));
vi.mock("../../lib/toastStore", () => ({ showToast }));

import Contact from "./Contact";

function submit(email) {
  fireEvent.change(screen.getByPlaceholderText("Enter your e-mail..."), {
    target: { name: "email", value: email },
  });
  fireEvent.click(screen.getByRole("button", { name: "JOIN US" }));
}

beforeEach(() => vi.resetAllMocks());

// The form once posted to a Netlify endpoint that doesn't exist here, got a
// 405, and still said "Successfully joined". The toast must now follow the
// real result.
describe("mailing list sign-up", () => {
  it("sends the address through the contact API, then confirms and clears the field", async () => {
    sendContactMessage.mockResolvedValue({ message: "ok" });
    render(<Contact />);
    submit("fan@example.com");

    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith(
        "Successfully joined our mailing list!",
        "success",
      ),
    );
    expect(sendContactMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "fan@example.com",
        message: expect.stringContaining("fan@example.com"),
        idempotencyKey: expect.any(String),
      }),
    );
    expect(screen.getByPlaceholderText("Enter your e-mail...").value).toBe("");
  });

  it("does not claim success when the request fails, and keeps the address", async () => {
    sendContactMessage.mockRejectedValue({
      response: { data: { message: "Enter a valid email address" } },
    });
    render(<Contact />);
    submit("fan@example.com");

    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith(
        "Enter a valid email address",
        "error",
      ),
    );
    expect(showToast).not.toHaveBeenCalledWith(expect.anything(), "success");
    expect(screen.getByPlaceholderText("Enter your e-mail...").value).toBe(
      "fan@example.com",
    );
  });

  it("reuses the idempotency key when the same address is resent after a failure", async () => {
    sendContactMessage.mockRejectedValueOnce(new Error("network"));
    sendContactMessage.mockResolvedValueOnce({});
    render(<Contact />);
    submit("fan@example.com");
    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith(
        "Submission failed. Please try again.",
        "error",
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "JOIN US" }));
    await waitFor(() => expect(sendContactMessage).toHaveBeenCalledTimes(2));

    const [first, second] = sendContactMessage.mock.calls.map(
      (call) => call[0].idempotencyKey,
    );
    expect(second).toBe(first);
  });
});
