import React from "react";
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Card from "./Card";
import type { Product } from "../../api/marketplaceApi";

type CardTestProduct = Product & {
  img?: string | null;
  img2?: string | null;
  admissionKind?: string | null;
  isNew?: boolean;
};

const renderCard = (item: Partial<CardTestProduct> = {}) =>
  render(
    <MemoryRouter>
      <Card
        item={{
          id: 1,
          title: "Hoodie",
          price: 10,
          quantity: 1,
          acceptedPaymentMethods: ["USDC"],
          ...item,
        }}
      />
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

  it("offers responsive Cloudinary variants without changing the fallback URL", () => {
    const { container } = renderCard({
      img: "https://res.cloudinary.com/demo/image/upload/v1/products/front.jpg",
    });
    const image = container.querySelector(".mainImg");
    if (!image) throw new Error("Expected the main product image.");
    expect(image).toHaveAttribute(
      "src",
      "https://res.cloudinary.com/demo/image/upload/w_400,q_auto,f_auto/v1/products/front.jpg",
    );
    expect(image).toHaveAttribute("sizes", "195px");
    expect(image.getAttribute("srcset")).toContain("w_240");
    expect(image.getAttribute("srcset")).toContain("w_400");
  });

  it("does not add a misleading srcset for non-Cloudinary images", () => {
    const { container } = renderCard({ img: "https://example.com/front.jpg" });
    expect(container.querySelector(".mainImg")).not.toHaveAttribute("srcset");
  });

  it("prioritizes initial viewport images and keeps later cards lazy", () => {
    const { container, rerender } = renderCard({ img: "front.jpg" });
    let image = container.querySelector(".mainImg");
    expect(image).toHaveAttribute("loading", "lazy");
    expect(image).toHaveAttribute("decoding", "async");

    rerender(
      <MemoryRouter>
        <Card
          item={{ id: 1, title: "Hoodie", price: 10, img: "front.jpg" }}
          priority
        />
      </MemoryRouter>,
    );
    image = container.querySelector(".mainImg");
    expect(image).toHaveAttribute("loading", "eager");
    expect(image).toHaveAttribute("fetchpriority", "high");
  });

  it.each([
    ["no second photo", { img: "front.jpg", img2: null }],
    ["the same photo twice", { img: "front.jpg", img2: "front.jpg" }],
  ] as const)("skips the hover image when there is %s", (_label, item) => {
    const { container } = renderCard(item);
    expect(container.querySelector(".secondImg")).toBeNull();
    expect(container.querySelector(".mainImg")).toHaveAttribute(
      "src",
      "front.jpg",
    );
  });
});
