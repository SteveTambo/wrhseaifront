import React, { useState } from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProductSizeSelect from "./ProductSizeSelect";

const rememberCountry = (country: string) =>
  localStorage.setItem(
    "wrhse_country",
    JSON.stringify({ country, at: Date.now() }),
  );

function Harness({
  sizes,
  isSneaker = false,
  isFashion = false,
}: {
  sizes: string[];
  isSneaker?: boolean;
  isFashion?: boolean;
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
    ).toEqual(["Choose a size", "XS", "S", "M", "L", "XL", "2XL", "3XL"]);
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

  it.each([
    ["us", "US", ["Choose a shoe size", "7", "8.5"]],
    ["gb", "UK", ["Choose a shoe size", "6.5", "8"]],
    ["ke", "EU", ["Choose a shoe size", "40", "42"]],
  ])(
    "starts a shopper in %s on their country's sizing system",
    (country, system, options) => {
      localStorage.clear();
      rememberCountry(country);
      render(<Harness sizes={["EU 40", "EU 42"]} isSneaker />);
      expect(screen.getByLabelText("Size system")).toHaveValue(system);
      expect(
        Array.from(
          (screen.getByLabelText("Shoe size") as HTMLSelectElement).options,
        ).map((option) => option.text),
      ).toEqual(options);
    },
  );

  it("keeps a system the shopper picked over the detected country", async () => {
    localStorage.clear();
    rememberCountry("gb");
    render(<Harness sizes={["EU 40", "EU 42"]} isSneaker />);
    await userEvent.selectOptions(screen.getByLabelText("Size system"), "CM");
    expect(screen.getByLabelText("Size system")).toHaveValue("CM");
  });
});

describe("ProductSizeSelect waist sizes", () => {
  it("labels a jeans listing's picker Waist and offers its waist sizes", async () => {
    render(<Harness sizes={["W30", "W32"]} isFashion />);
    const picker = screen.getByRole("combobox", { name: "Waist (in)" });
    await userEvent.selectOptions(picker, "W32");
    expect(picker).toHaveValue("W32");
    expect(screen.queryByRole("option", { name: "M" })).toBeNull();
  });

  describe("ProductSizeSelect garment-specific sizes", () => {
    it("labels men's collar sizes and displays inches to shoppers", () => {
      render(<Harness sizes={["C14", "C14.5"]} isFashion />);
      expect(screen.getByLabelText("Collar (in)")).toBeInTheDocument();
      expect(
        screen.getByRole("option", { name: "14.5 in" }),
      ).toBeInTheDocument();
    });

    it("labels women's numeric dress sizes with their UK system", () => {
      render(<Harness sizes={["UK 8", "UK 10"]} isFashion />);
      expect(screen.getByLabelText("Dress size (UK)")).toBeInTheDocument();
      expect(screen.getByRole("option", { name: "UK 10" })).toBeInTheDocument();
    });

    it("labels men's suit sizes by chest and jacket length", () => {
      render(<Harness sizes={["38S", "38R", "38L"]} isFashion />);
      expect(
        screen.getByLabelText("Suit size (chest/length)"),
      ).toBeInTheDocument();
      expect(screen.getByRole("option", { name: "38R" })).toBeInTheDocument();
    });
  });
});
