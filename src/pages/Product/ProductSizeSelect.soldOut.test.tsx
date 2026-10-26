import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProductSizeSelect from "./ProductSizeSelect";
import { soldOutSizes } from "../../lib/sizeAvailability";

// Regression: a sold-out size either vanished from the list (sneakers) or
// stayed choosable (fashion), so shoppers never saw that it was sold out.
const options = (label: string) =>
  Array.from((screen.getByLabelText(label) as HTMLSelectElement).options).map(
    (option) => ({ text: option.text, disabled: option.disabled }),
  );

describe("sold-out sizes", () => {
  it("lists a sold-out apparel size greyed out and says so", () => {
    const sizes = ["S", "M", "XXL"];
    render(
      <ProductSizeSelect
        sizes={sizes}
        value=""
        onChange={() => {}}
        isFashion
        soldOut={soldOutSizes(sizes, { S: 2, M: 0 })}
      />,
    );
    expect(options("Size")).toEqual([
      { text: "Choose a size", disabled: false },
      { text: "S", disabled: false },
      { text: "M · Sold out", disabled: true },
      { text: "2XL · Sold out", disabled: true },
    ]);
    expect(screen.getByRole("note")).toHaveTextContent("Sold out: M, 2XL");
  });

  it("marks sold-out shoe sizes in the shopper's size system", async () => {
    const sizes = ["EU 40", "EU 42"];
    render(
      <ProductSizeSelect
        sizes={sizes}
        value=""
        onChange={() => {}}
        isSneaker
        soldOut={soldOutSizes(sizes, { "EU 40": 0, "EU 42": 3 })}
      />,
    );
    await userEvent.selectOptions(screen.getByLabelText("Size system"), "UK");
    expect(options("Shoe size")).toEqual([
      { text: "Choose a shoe size", disabled: false },
      { text: "6.5 · Sold out", disabled: true },
      { text: "8", disabled: false },
    ]);
    expect(screen.getByRole("note")).toHaveTextContent("Sold out: 6.5");
  });

  it("shows no note when every size is in stock or stock isn't tracked", () => {
    render(
      <ProductSizeSelect
        sizes={["S", "M"]}
        value=""
        onChange={() => {}}
        soldOut={soldOutSizes(["S", "M"], null)}
      />,
    );
    expect(screen.queryByRole("note")).toBeNull();
    expect(options("Size").every((option) => !option.disabled)).toBe(true);
  });
});
