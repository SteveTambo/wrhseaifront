import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import NewsletterDialog from "./NewsletterDialog";
import { makeRequest } from "../../makeRequest";
import { subscribeNewsletter } from "../../api/newsletterApi";

vi.mock("../../makeRequest", () => ({ makeRequest: { post: vi.fn() } }));
let navigate: ReturnType<typeof useNavigate>;
const NavigateProbe = () => {
  navigate = useNavigate();
  return null;
};
const mount = (path: string = "/") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <NavigateProbe />
      <NewsletterDialog />
    </MemoryRouter>,
  );
const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

const getSignupForm = (): HTMLFormElement => {
  const form = screen
    .getByRole("button", { name: "SIGN ME UP" })
    .closest("form");
  if (!form) throw new Error("Expected the newsletter sign-up form.");
  return form;
};
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  sessionStorage.clear();
  vi.mocked(makeRequest.post).mockReset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("newsletter invitation", () => {
  it("waits 20 seconds and returns a week after being closed", () => {
    mount();
    advance(19999);
    expect(screen.queryByRole("dialog")).toBeNull();
    advance(1);
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(
      screen.getByRole("img", { name: "WRHSE events ticket" }),
    ).toHaveAttribute("src", "/img/tile-events-soft.webp");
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

  it("stays away after a footer signup, even mid-countdown", async () => {
    vi.mocked(makeRequest.post).mockResolvedValue({ data: {} });
    mount();
    advance(10000);
    await subscribeNewsletter({
      email: "buyer@example.com",
      source: "mailing-list-form",
    });
    advance(30000);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("treats leaving the page while open as a dismissal", () => {
    mount("/store/demo");
    advance(20000);
    expect(screen.getByRole("dialog")).toBeTruthy();
    act(() => navigate("/login"));
    expect(screen.queryByRole("dialog")).toBeNull();
    act(() => navigate("/store/demo"));
    advance(30000);
    expect(screen.queryByRole("dialog")).toBeNull();
    cleanup();
    sessionStorage.clear();
    mount();
    advance(30000);
    expect(screen.queryByRole("dialog")).toBeNull();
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
    vi.mocked(makeRequest.post)
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ data: {} });
    mount();
    advance(20000);
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "buyer@example.com" },
    });
    fireEvent.click(screen.getByLabelText("Womens"));
    await act(async () => fireEvent.submit(getSignupForm()));
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(localStorage.getItem("wrhse.newsletter.v1")).toBeNull();
    await act(async () => fireEvent.submit(getSignupForm()));
    const [first, second] = vi.mocked(makeRequest.post).mock.calls;
    expect(first?.[1]).toMatchObject({ interests: ["Womens"] });
    expect(second).toEqual(first);
    expect(
      JSON.parse(localStorage.getItem("wrhse.newsletter.v1") ?? "{}")
        .subscribed,
    ).toBe(true);
    cleanup();
    sessionStorage.clear();
    advance(30 * 24 * 60 * 60 * 1000);
    mount();
    advance(20000);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("offers the 50 reward points without saying whether an account exists", async () => {
    vi.mocked(makeRequest.post).mockResolvedValueOnce({ data: {} });
    mount();
    advance(20000);
    expect(
      screen.getByText(/Use the email of your WRHSE account and get/),
    ).toBeTruthy();
    expect(screen.getByText("50 reward points")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "buyer@example.com" },
    });
    await act(async () => fireEvent.submit(getSignupForm()));
    expect(
      screen.getByText(
        "If this email has a WRHSE account, we've added 50 reward points to it.",
      ),
    ).toBeTruthy();
  });
});
