import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import PaymentTotalsSummary from "./PaymentTotalsSummary";
import { singleAmountTotals } from "../../lib/orderTotals";

describe("PaymentTotalsSummary", () => {
  it("shows VAT, the transaction fee and the total for the Pro subscription", () => {
    render(
      <PaymentTotalsSummary
        label="Pro access for 30 days"
        totals={singleAmountTotals(5, { vat: true })}
      />,
    );
    expect(screen.getByText("VAT (16%)").nextSibling).toHaveTextContent(
      "0.80 USDC",
    );
    expect(
      screen.getByText("Transaction fee (1.6%)").nextSibling,
    ).toHaveTextContent("0.08 USDC");
    expect(screen.getByText("Total to pay").nextSibling).toHaveTextContent(
      "5.88 USDC",
    );
  });

  it("leaves out the VAT row for a payment without VAT", () => {
    render(
      <PaymentTotalsSummary
        label="Donation amount"
        totals={singleAmountTotals(10)}
      />,
    );
    expect(screen.queryByText("VAT (16%)")).toBeNull();
    expect(screen.getByText("Total to pay").nextSibling).toHaveTextContent(
      "10.16 USDC",
    );
  });
});
