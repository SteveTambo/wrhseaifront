import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ServerWakingNotice from "./ServerWakingNotice";
import { beginServerWaking, endServerWaking } from "../../lib/serverWaking";

describe("ServerWakingNotice", () => {
  afterEach(() => {
    endServerWaking();
    vi.useRealTimers();
  });

  it("offers a reload when the server keeps waking beyond a minute", () => {
    vi.useFakeTimers();
    render(<ServerWakingNotice />);

    act(() => beginServerWaking());
    act(() => vi.advanceTimersByTime(1500));
    expect(screen.getByText(/Waking the server up/i)).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(60_000));
    expect(
      screen.getByText(/taking longer than expected/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Retry loading" }),
    ).toBeInTheDocument();
  });
});
