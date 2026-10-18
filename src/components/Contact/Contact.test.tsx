import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render as rtlRender,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const subscribeNewsletter = vi.hoisted(() => vi.fn());
const showToast = vi.hoisted(() => vi.fn());
vi.mock("../../api/newsletterApi", () => ({ subscribeNewsletter }));
vi.mock("../../lib/toastStore", () => ({ showToast }));

import Contact from "./Contact";

// The consent line links to /privacy.
const render = (ui: React.ReactNode) =>
  rtlRender(<MemoryRouter>{ui}</MemoryRouter>);

function submit(email: string) {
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
  it("sends the address through the newsletter API, then confirms and clears the field", async () => {
    subscribeNewsletter.mockResolvedValue({ message: "ok" });
    render(<Contact />);
    submit("fan@example.com");

    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith(
        "Successfully joined our mailing list!",
        "success",
      ),
    );
    expect(subscribeNewsletter).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "fan@example.com",
        source: "mailing-list-form",
      }),
    );
    expect(
      (screen.getByPlaceholderText("Enter your e-mail...") as HTMLInputElement)
        .value,
    ).toBe("");
  });

  it("does not claim success when the request fails, and keeps the address", async () => {
    subscribeNewsletter.mockRejectedValue({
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
    expect(
      (screen.getByPlaceholderText("Enter your e-mail...") as HTMLInputElement)
        .value,
    ).toBe("fan@example.com");
  });

  it("resends the same subscription when the same address is resent after a failure", async () => {
    subscribeNewsletter.mockRejectedValueOnce(new Error("network"));
    subscribeNewsletter.mockResolvedValueOnce({});
    render(<Contact />);
    submit("fan@example.com");
    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith(
        "Submission failed. Please try again.",
        "error",
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "JOIN US" }));
    await waitFor(() => expect(subscribeNewsletter).toHaveBeenCalledTimes(2));

    const [first, second] = subscribeNewsletter.mock.calls.map(
      (call) => call[0].email,
    );
    expect(second).toBe(first);
  });
});

describe("mailing list consent", () => {
  it("says what joining agrees to and links the privacy policy", () => {
    render(<Contact />);
    expect(
      screen.getByText(/agree to receive WRHSE marketing emails/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Privacy Policy" }),
    ).toHaveAttribute("href", "/privacy");
    expect(
      screen.getByRole("textbox", { name: "Email address" }),
    ).toBeRequired();
  });
});
