// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import NewsletterDialog from "./NewsletterDialog";
import { subscribeNewsletter } from "../../api/newsletterApi";

vi.mock("../../api/newsletterApi", () => ({ subscribeNewsletter: vi.fn() }));
const mount = (path = "/") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <NewsletterDialog />
    </MemoryRouter>,
  );
const advance = (ms) => act(() => vi.advanceTimersByTime(ms));
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  sessionStorage.clear();
  vi.mocked(subscribeNewsletter).mockReset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("newsletter invitation", () => {
  it("waits 20 seconds and respects the dismissal cooldown", () => {
    mount();
    advance(19999);
    expect(screen.queryByRole("dialog")).toBeNull();
    advance(1);
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Close newsletter dialog" }),
    );
    cleanup();
    sessionStorage.clear();
    mount();
    advance(20000);
    expect(screen.queryByRole("dialog")).toBeNull();
    cleanup();
    advance(7 * 24 * 60 * 60 * 1000);
    mount();
    advance(20000);
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("never interrupts account or receipt pages", () => {
    for (const path of ["/login", "/account/profile", "/verify/order123"]) {
      mount(path);
      advance(30000);
      expect(screen.queryByRole("dialog")).toBeNull();
      cleanup();
    }
  });

  it("retries the same subscription and suppresses future invitations only after success", async () => {
    vi.mocked(subscribeNewsletter)
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({});
    mount();
    advance(20000);
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "buyer@example.com" },
    });
    fireEvent.click(screen.getByLabelText("Womens"));
    await act(async () =>
      fireEvent.submit(
        screen.getByRole("button", { name: "SIGN ME UP" }).closest("form"),
      ),
    );
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(localStorage.getItem("wrhse.newsletter.v1")).toBeNull();
    await act(async () =>
      fireEvent.submit(
        screen.getByRole("button", { name: "SIGN ME UP" }).closest("form"),
      ),
    );
    const [first, second] = vi.mocked(subscribeNewsletter).mock.calls;
    expect(first[0].interests).toContain("Womens");
    expect(second[0]).toEqual(first[0]);
    expect(
      JSON.parse(localStorage.getItem("wrhse.newsletter.v1")).subscribed,
    ).toBe(true);
    cleanup();
    sessionStorage.clear();
    mount();
    advance(20000);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
