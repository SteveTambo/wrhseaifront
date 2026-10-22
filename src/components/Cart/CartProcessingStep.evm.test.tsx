import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import CartProcessingStep from "./CartProcessingStep";
import { evmPaymentStage } from "../../hooks/useEvmPaymentFlow";

describe("EVM payments use the same processing screen", () => {
  it("maps the EVM flow's wording onto the shared stages", () => {
    expect(evmPaymentStage(null)).toBeNull();
    expect(
      evmPaymentStage("Checking your wallet for unconfirmed payments"),
    ).toBe("preparing");
    expect(evmPaymentStage("Confirm payment 2 of 3 in your wallet")).toBe(
      "wallet",
    );
    expect(evmPaymentStage("Waiting for payment 2 of 3 to confirm")).toBe(
      "confirming",
    );
    expect(evmPaymentStage("Checking payment and settlement")).toBe(
      "verifying",
    );
    expect(evmPaymentStage("Checking whether your payment went through")).toBe(
      "verifying",
    );
  });

  it("names the network and shows which transfer the wallet is on", () => {
    render(
      <CartProcessingStep
        stage="wallet"
        total={5.88}
        paymentMethod="USDC"
        network="Base Sepolia"
        detail="Confirm payment 2 of 3 in your wallet"
      />,
    );
    expect(screen.getByText("Confirming on Base Sepolia")).toBeTruthy();
    expect(
      screen.getByText("Confirm payment 2 of 3 in your wallet"),
    ).toBeTruthy();
  });

  it("still says Solana by default", () => {
    render(
      <CartProcessingStep stage="confirming" total={5} paymentMethod="USDC" />,
    );
    expect(screen.getByText("Confirming on Solana")).toBeTruthy();
  });
});
