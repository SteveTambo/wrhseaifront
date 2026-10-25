import React, { useState } from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProductSizeSelect from "./ProductSizeSelect";

function Harness({
  sizes,
  isSneaker = false,
  isFashion = false,
  shoeSizeSystem,
}: {
  sizes: string[];
  isSneaker?: boolean;
  isFashion?: boolean;
  shoeSizeSystem?: "EU" | "UK" | "US" | "CM";
}) {
  const [size, setSize] = useState("");
  return (
    <>
      <ProductSizeSelect
        sizes={sizes}
        value={size}
        onChange={setSize}
        isSneaker={isSneaker}
        isFashion={isFashion}
        shoeSizeSystem={shoeSizeSystem}
      />
      <output>{size || "none"}</output>
    </>
  );
}

describe("ProductSizeSelect", () => {
  it("offers the merchant's sizes and reports the choice", async () => {
    render(<Harness sizes={["S", "M", "L"]} />);
    expect(screen.getByRole("option", { name: "Choose a size" })).toBeTruthy();
    await userEvent.selectOptions(screen.getByLabelText("Size"), "M");
    expect(screen.getByRole("status").textContent).toBe("M");
  });

  it("renders nothing for a product without sizes", () => {
    render(<Harness sizes={[]} />);
    expect(screen.queryByLabelText("Size")).toBeNull();
  });

  it("offers the standard apparel range for Fashion listings", () => {
    render(<Harness sizes={[]} isFashion />);
    expect(
      Array.from(
        (screen.getByLabelText("Size") as HTMLSelectElement).options,
      ).map((option) => option.text),
    ).toEqual(["Choose a size", "S", "M", "L", "XL", "2XL"]);
  });

  it("offers a size system beside available shoe numbers", async () => {
    render(<Harness sizes={["EU 40", "EU 42"]} isSneaker />);
    const system = screen.getByLabelText("Size system");
    const shoeSize = screen.getByLabelText("Shoe size");
    expect(system).toBeTruthy();
    expect(shoeSize).toBeTruthy();
    expect(
      Array.from((shoeSize as HTMLSelectElement).options).map(
        (option) => option.text,
      ),
    ).toEqual(["Choose a shoe size", "40", "42"]);

    await userEvent.selectOptions(system, "US");
    expect(
      Array.from((shoeSize as HTMLSelectElement).options).map(
        (option) => option.text,
      ),
    ).toEqual(["Choose a shoe size", "7", "8.5"]);
    await userEvent.selectOptions(shoeSize, "7");
    expect(screen.getByRole("status").textContent).toBe("US 7");
  });

  it("starts with the shoe sizing system selected by the merchant", () => {
    render(
      <Harness sizes={["EU 40", "EU 42"]} isSneaker shoeSizeSystem="UK" />,
    );
    expect(screen.getByLabelText("Size system")).toHaveValue("UK");
    expect(
      Array.from(
        (screen.getByLabelText("Shoe size") as HTMLSelectElement).options,
      ).map((option) => option.text),
    ).toEqual(["Choose a shoe size", "6.5", "8"]);
  });
});
