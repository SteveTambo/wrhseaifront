import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import DonateLauncher from "./DonateLauncher";

const loaded = vi.hoisted(() => vi.fn());

vi.mock("./Donate", () => {
  loaded();
  return {
    default: ({ autoOpen }: { autoOpen?: boolean }) => (
      <div>{autoOpen ? "donation checkout open" : "donation checkout"}</div>
    ),
  };
});

describe("DonateLauncher", () => {
  it("shows the Donate button without loading the checkout", () => {
    render(<DonateLauncher store={{ id: 1, name: "Acme" }} />);
    expect(screen.getByRole("button", { name: /Donate/ })).toHaveClass(
      "donateTrigger",
    );
    expect(screen.queryByText(/donation checkout/)).toBeNull();
  });

  it("opens the checkout on the first tap", async () => {
    render(<DonateLauncher store={{ id: 1, name: "Acme" }} />);
    fireEvent.click(screen.getByRole("button", { name: /Donate/ }));
    expect(await screen.findByText("donation checkout open")).toBeTruthy();
  });
});
