// @ts-nocheck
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
    {
      theme: "cinema",
      illustration: "ticket",
      title: "Tonight's screenings, soon",
      accessibleName: "Illustration of a cinema ticket",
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

  it("cycles the four cinema illustrations: ticket, popcorn, clapper and reel", () => {
    const names = [0, 1, 2, 3, 4].map((index) => {
      const { container, unmount } = render(
        <CardPlaceholder theme="cinema" category="Cinema" index={index} />,
      );
      const name = container
        .querySelector("svg")
        .getAttribute("data-illustration");
      unmount();
      return name;
    });
    expect(names).toEqual(["ticket", "popcorn", "clapper", "reel", "ticket"]);
  });

  it("styles the cinema card with its own class, apart from beauty and food", () => {
    const { container } = render(
      <CardPlaceholder theme="cinema" category="Cinema" />,
    );
    expect(container.firstChild).toHaveClass("cardPlaceholder--cinema");
    expect(container.firstChild).not.toHaveClass("cardPlaceholder--beauty");
    expect(container.firstChild).not.toHaveClass("cardPlaceholder--food");
  });

  it("keeps the generic placeholder for other product rows", () => {
    render(<CardPlaceholder category="Events" />);

    expect(screen.getByText("COMING SOON")).toBeInTheDocument();
    expect(screen.getByText("EVENTS")).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});
