import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import HeroHeadline from "./HeroHeadline";

describe("HeroHeadline", () => {
  it("shows a concise homepage headline", () => {
    render(<HeroHeadline />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Shop independent brands. Pay directly.",
      }),
    ).toBeVisible();
  });
});
