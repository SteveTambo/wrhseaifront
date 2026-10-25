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
  const [quantity, setQuantity] = useState(0);
  const setField: SetProductField = (field) => (event) => {
    if (field === "sizes") setSizes(event.target.value as string[]);
    if (field === "sizeInventory")
      setSizeInventory(event.target.value as Record<string, number>);
    if (field === "quantity") setQuantity(event.target.value as number);
  };

  return (
    <>
      <ProductSizesField
        kind="sneakers"
        sizes={sizes}
        setField={setField}
        sizeInventory={sizeInventory}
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

function FashionHarness() {
  const [sizes, setSizes] = useState<string[]>([]);
  const [sizeInventory, setSizeInventory] = useState<Record<
    string,
    number
  > | null>(null);
  const [quantity, setQuantity] = useState(0);
  const setField: SetProductField = (field) => (event) => {
    if (field === "sizes") setSizes(event.target.value as string[]);
    if (field === "sizeInventory")
      setSizeInventory(event.target.value as Record<string, number>);
    if (field === "quantity") setQuantity(event.target.value as number);
  };

  return (
    <>
      <ProductSizesField
        sizes={sizes}
        setField={setField}
        sizeInventory={sizeInventory}
      />
      <output aria-label="Total stock">{quantity}</output>
      <output aria-label="Fashion size inventory">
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

  it("takes sizes in EU only, with no sizing system to choose", async () => {
    render(<Harness />);
    expect(
      screen.queryByRole("combobox", { name: "Shoe sizing system" }),
    ).toBeNull();
    await userEvent.click(screen.getByRole("checkbox", { name: "40" }));
    await userEvent.clear(
      screen.getByRole("spinbutton", { name: "Pairs in shoe size 40" }),
    );
    await userEvent.type(
      screen.getByRole("spinbutton", { name: "Pairs in shoe size 40" }),
      "2",
    );

    expect(screen.getByLabelText("Selected sizes")).toHaveTextContent(
      '["EU 40"]',
    );
    expect(screen.getByLabelText("Size inventory")).toHaveTextContent(
      '{"EU 40":2}',
    );
  });
});

describe("ProductSizesField fashion inventory", () => {
  it("tracks the quantity for each selected apparel size", async () => {
    render(<FashionHarness />);
    await userEvent.click(screen.getByRole("checkbox", { name: "M" }));
    await userEvent.clear(
      screen.getByRole("spinbutton", { name: "Quantity in size M" }),
    );
    await userEvent.type(
      screen.getByRole("spinbutton", { name: "Quantity in size M" }),
      "6",
    );

    expect(screen.getByLabelText("Total stock")).toHaveTextContent("6");
    expect(screen.getByLabelText("Fashion size inventory")).toHaveTextContent(
      '{"M":6}',
    );
  });

  it("uses the migrated per-size quantity when an existing size map is absent", () => {
    render(
      <ProductSizesField
        sizes={["S", "M"]}
        setField={() => () => {}}
        kind="fashion"
      />,
    );

    expect(
      screen.getByRole("spinbutton", { name: "Quantity in size S" }),
    ).toHaveValue(100);
    expect(
      screen.getByRole("spinbutton", { name: "Quantity in size M" }),
    ).toHaveValue(100);
  });
});
