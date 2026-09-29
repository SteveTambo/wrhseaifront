// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import CardPlaceholder from "./CardPlaceholder";

describe("CardPlaceholder", () => {
  it.each([
    {
      theme: "beauty",
      illustration: "serum",
      title: "Skincare finds coming soon",
      accessibleName: "Illustration of a serum beauty product",
    },
    {
      theme: "food",
      illustration: "burger",
      title: "Food stalls are coming soon",
      accessibleName: "Illustration of burger from a food stall",
    },
  ])(
    "shows $theme artwork and copy",
    ({ theme, illustration, title, accessibleName }) => {
      render(<CardPlaceholder theme={theme} category={theme} />);

      expect(screen.getByRole("img", { name: accessibleName })).toHaveAttribute(
        "data-illustration",
        illustration,
      );
      expect(screen.getByText(title)).toBeInTheDocument();
      expect(screen.getByText("SOON")).toBeInTheDocument();
    },
  );

  it("keeps the generic placeholder for other product rows", () => {
    render(<CardPlaceholder category="Events" />);

    expect(screen.getByText("COMING SOON")).toBeInTheDocument();
    expect(screen.getByText("EVENTS")).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});
