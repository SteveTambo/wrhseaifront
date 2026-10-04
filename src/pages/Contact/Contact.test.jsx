import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

const { sendContactMessage } = vi.hoisted(() => ({
  sendContactMessage: vi.fn(),
}));
vi.mock("../../api/contactApi", () => ({ sendContactMessage }));
vi.mock("../../hooks/useDocumentMeta", () => ({ default: () => {} }));

import Contact from "./Contact";

/** @param {object} [state] */
const renderContact = (state) =>
  render(
    <MemoryRouter initialEntries={[{ pathname: "/contact", state }]}>
      <Contact />
    </MemoryRouter>,
  );

/** @param {ReturnType<typeof userEvent.setup>} user */
async function fill(user, message = "Where is my order?") {
  await user.type(screen.getByLabelText("Your name"), "Ada");
  await user.type(screen.getByLabelText("Your email"), "ada@example.com");
  await user.type(screen.getByRole("textbox", { name: /Message/ }), message);
}

describe("Contact", () => {
  beforeEach(() => sendContactMessage.mockReset());

  it("sends the message once and replaces the form with a confirmation", async () => {
    const user = userEvent.setup();
    sendContactMessage.mockResolvedValue({});
    renderContact();
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findByText("Message sent")).toBeInTheDocument();
    expect(sendContactMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Ada",
        email: "ada@example.com",
        message: "Where is my order?",
        idempotencyKey: expect.any(String),
      }),
    );
    await user.click(screen.getByRole("button", { name: "Send another" }));
    expect(screen.getByLabelText("Your name")).toHaveValue("");
  });

  it("reuses the idempotency key when the same message is resent after a failure", async () => {
    const user = userEvent.setup();
    sendContactMessage
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce({});
    renderContact();
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "main@habixgroup.top",
    );
    await user.click(screen.getByRole("button", { name: "Send message" }));
    await screen.findByText("Message sent");
    const [first, second] = sendContactMessage.mock.calls;
    expect(second[0].idempotencyKey).toBe(first[0].idempotencyKey);
  });

  it("rejects whitespace-only fields without sending", async () => {
    const user = userEvent.setup();
    renderContact();
    await fill(user, "   ");
    await user.click(screen.getByRole("button", { name: "Send message" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Please fill in all three fields.",
    );
    expect(sendContactMessage).not.toHaveBeenCalled();
  });

  it("shows the API's message when sending fails", async () => {
    const user = userEvent.setup();
    sendContactMessage.mockRejectedValueOnce(
      Object.assign(new Error("429"), {
        response: { data: { message: "Too many messages." } },
      }),
    );
    renderContact();
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Too many messages.",
    );
    expect(sendContactMessage).toHaveBeenCalledTimes(1);
  });

  it("prefills from router state", () => {
    renderContact({
      prefill: { name: "Bo", email: "bo@example.com", message: 7 },
    });
    expect(screen.getByLabelText("Your name")).toHaveValue("Bo");
    expect(screen.getByLabelText("Your email")).toHaveValue("bo@example.com");
    expect(screen.getByRole("textbox", { name: /Message/ })).toHaveValue("");
  });
});
