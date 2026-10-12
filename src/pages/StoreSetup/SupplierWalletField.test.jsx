import React, { useState } from "react";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import SupplierWalletField from "./SupplierWalletField";
import { couldBeSolanaAddress, isSolanaAddress } from "../../lib/solanaAddress";

const SOLANA = "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin";
const EVM = "0x" + "ab".repeat(20);

function Harness({ initial = "" }) {
  const [value, setValue] = useState(initial);
  return (
    <SupplierWalletField
      value={value}
      setField={() => (/** @type {{ target: { value: string } }} */ e) =>
        setValue(e.target.value)
      }
      hint="Supplier hint"
    />
  );
}

const input = () => screen.getByLabelText(/Supplier wallet address/);

describe("SupplierWalletField", () => {
  it("shows that only Solana wallets are allowed", () => {
    render(<Harness />);
    expect(screen.getByText("Only Solana wallets allowed")).toBeInTheDocument();
    expect(screen.getByText("Supplier hint")).toBeInTheDocument();
  });

  it("accepts a Solana address, trimmed", () => {
    render(<Harness />);
    fireEvent.change(input(), { target: { value: `  ${SOLANA} ` } });
    expect(input()).toHaveValue(SOLANA);
    expect(input()).toHaveAttribute("aria-invalid", "false");
  });

  it("keeps an EVM address visible and says why it is not allowed", () => {
    render(<Harness />);
    fireEvent.change(input(), { target: { value: EVM } });
    expect(input()).toHaveValue(EVM);
    expect(input()).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("EVM (0x) address");
  });

  it("flags characters Solana addresses never use, and over-long input", () => {
    render(<Harness />);
    fireEvent.change(input(), { target: { value: "abcO" } });
    expect(input()).toHaveValue("abcO");
    expect(screen.getByRole("alert")).toHaveTextContent("Not a Solana address");
    fireEvent.change(input(), { target: { value: SOLANA + "AB" } });
    expect(screen.getByRole("alert")).toHaveTextContent("Not a Solana address");
    fireEvent.change(input(), { target: { value: "9xQe" } });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("flags a full-length string that is not a real address", () => {
    render(<Harness />);
    fireEvent.change(input(), { target: { value: "1".repeat(40) } });
    expect(
      screen.getByText("This is not a valid Solana address."),
    ).toBeInTheDocument();
  });
});

describe("solanaAddress", () => {
  it("tells real addresses from partial, EVM and junk input", () => {
    expect(isSolanaAddress(SOLANA)).toBe(true);
    expect(isSolanaAddress("11111111111111111111111111111111")).toBe(true);
    expect(isSolanaAddress(SOLANA.slice(0, 20))).toBe(false);
    expect(isSolanaAddress(EVM)).toBe(false);
    expect(couldBeSolanaAddress(SOLANA.slice(0, 20))).toBe(true);
    expect(couldBeSolanaAddress("0x12")).toBe(false);
  });
});
