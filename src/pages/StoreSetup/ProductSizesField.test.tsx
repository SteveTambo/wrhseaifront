import React, { useState } from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProductSizesField from "./ProductSizesField";
import type { SetProductField } from "./ProductFormFields.types";

function Harness({
  legacyInventoryQuantity = null,
}: {
  legacyInventoryQuantity?: number | null;
}) {
  const [sizes, setSizes] = useState<string[]>([]);
  const [sizeInventory, setSizeInventory] = useState<Record<
    string,
    number
  > | null>(null);
  const [shoeSizeSystem, setShoeSizeSystem] = useState<
    "EU" | "UK" | "US" | "CM"
  >("EU");
  const [quantity, setQuantity] = useState(0);
  const setField: SetProductField = (field) => (event) => {
    if (field === "sizes") setSizes(event.target.value as string[]);
    if (field === "sizeInventory")
      setSizeInventory(event.target.value as Record<string, number>);
    if (field === "shoeSizeSystem")
      setShoeSizeSystem(event.target.value as "EU" | "UK" | "US" | "CM");
    if (field === "quantity") setQuantity(event.target.value as number);
  };

  return (
    <>
      <ProductSizesField
        kind="sneakers"
        sizes={sizes}
        setField={setField}
        sizeInventory={sizeInventory}
        shoeSizeSystem={shoeSizeSystem}
        legacyInventoryQuantity={legacyInventoryQuantity}
      />
      <output aria-label="Total stock">{quantity}</output>
      <output aria-label="Selected sizes">{JSON.stringify(sizes)}</output>
      <output aria-label="Size inventory">
        {JSON.stringify(sizeInventory)}
      </output>
    </>
  );
}

describe("ProductSizesField sneaker inventory", () => {
  it("tracks a separate pair count for each selected shoe size", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("checkbox", { name: "40" }));
    await userEvent.clear(
      screen.getByRole("spinbutton", { name: "Pairs in shoe size 40" }),
    );
    await userEvent.type(
      screen.getByRole("spinbutton", { name: "Pairs in shoe size 40" }),
      "3",
    );

    expect(screen.getByLabelText("Total stock")).toHaveTextContent("3");
    expect(
      screen.getByRole("spinbutton", { name: "Pairs in shoe size 40" }),
    ).toHaveValue(3);
  });

  it("explains that legacy shared stock must be allocated", () => {
    render(<Harness legacyInventoryQuantity={5} />);
    expect(
      screen.getByText(/allocate all pairs across sizes/i),
    ).toHaveTextContent("5");
  });

  it("lets merchants enter UK sizes while retaining canonical EU inventory keys", async () => {
    render(<Harness />);
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Shoe sizing system" }),
      "UK",
    );
    await userEvent.click(screen.getByRole("checkbox", { name: "6.5" }));
    await userEvent.clear(
      screen.getByRole("spinbutton", { name: "Pairs in shoe size 6.5" }),
    );
    await userEvent.type(
      screen.getByRole("spinbutton", { name: "Pairs in shoe size 6.5" }),
      "2",
    );

    expect(
      screen.getByRole("spinbutton", { name: "Pairs in shoe size 6.5" }),
    ).toHaveValue(2);
    expect(screen.getByLabelText("Selected sizes")).toHaveTextContent(
      '["EU 40"]',
    );
    expect(screen.getByLabelText("Size inventory")).toHaveTextContent(
      '{"EU 40":2}',
    );
  });
});
