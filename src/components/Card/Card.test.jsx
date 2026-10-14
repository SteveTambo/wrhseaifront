// @ts-nocheck
import React from "react";
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Card from "./Card";

const renderCard = (item) =>
  render(
    <MemoryRouter>
      <Card item={{ id: 1, title: "Hoodie", price: 10, ...item }} />
    </MemoryRouter>,
  );

describe("Card cinema badge", () => {
  it("marks a screening with the purple and black badge", () => {
    const { container } = renderCard({ admissionKind: "CINEMA" });
    expect(container.querySelector(".stageBadge--cinema")).toHaveTextContent(
      "Screening",
    );
  });

  it("does not badge ordinary products as screenings", () => {
    const { container } = renderCard({ isNew: true });
    expect(container.querySelector(".stageBadge--cinema")).toBeNull();
  });
});

describe("Card hover image", () => {
  it("renders a hover image only for a distinct second photo", () => {
    const { container } = renderCard({ img: "front.jpg", img2: "back.jpg" });
    expect(container.querySelector(".secondImg")).toHaveAttribute(
      "src",
      "back.jpg",
    );
  });

  it.each([
    ["no second photo", { img: "front.jpg", img2: null }],
    ["the same photo twice", { img: "front.jpg", img2: "front.jpg" }],
  ])("skips the hover image when there is %s", (_label, item) => {
    const { container } = renderCard(item);
    expect(container.querySelector(".secondImg")).toBeNull();
    expect(container.querySelector(".mainImg")).toHaveAttribute(
      "src",
      "front.jpg",
    );
  });
});
