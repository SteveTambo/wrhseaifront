import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import CartProcessingStep from "./CartProcessingStep";

/** @type {{ total: number, paymentMethod: "USDC" | "HBX" }} */
const props = { total: 11.76, paymentMethod: "USDC" };

describe("CartProcessingStep", () => {
  it("marks earlier stages done and the current one in progress", () => {
    render(<CartProcessingStep {...props} stage="verifying" />);

    const steps = screen.getAllByRole("listitem");
    expect(steps).toHaveLength(3);
    expect(steps[0]).toHaveTextContent("(done)");
    expect(steps[1]).toHaveTextContent("(done)");
    expect(steps[2]).toHaveAttribute("aria-current", "step");
    expect(steps[2]).toHaveTextContent("(in progress)");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Verifying your payment",
    );
  });

  it("tells the buyer not to pay again once the payment has been sent", () => {
    const { rerender } = render(
      <CartProcessingStep {...props} stage="wallet" />,
    );
    expect(screen.getByText(/until the payment is confirmed/i)).toBeVisible();
    expect(screen.queryByText(/do not pay again/i)).not.toBeInTheDocument();

    rerender(<CartProcessingStep {...props} stage="confirming" />);
    expect(screen.getByText(/do not pay again/i)).toBeVisible();
  });

  it("shows every step as waiting while the payment is prepared", () => {
    render(<CartProcessingStep {...props} stage="preparing" />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Preparing your payment",
    );
    for (const step of screen.getAllByRole("listitem")) {
      expect(step).toHaveTextContent("(waiting)");
      expect(step).not.toHaveAttribute("aria-current");
    }
  });

  it("shows the HBX estimate when paying in HBX", () => {
    render(
      <CartProcessingStep
        {...props}
        stage="wallet"
        paymentMethod="HBX"
        hbxTotal={100}
      />,
    );
    expect(screen.getByText(/About .* HBX/)).toBeVisible();
  });
});
