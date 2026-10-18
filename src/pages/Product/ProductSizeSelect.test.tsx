import React, { useState } from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProductSizeSelect from "./ProductSizeSelect";

function Harness({ sizes }: { sizes: string[] }) {
  const [size, setSize] = useState("");
  return (
    <>
      <ProductSizeSelect sizes={sizes} value={size} onChange={setSize} />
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
});
