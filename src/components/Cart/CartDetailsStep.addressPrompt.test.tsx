import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import CartDetailsStep from "./CartDetailsStep";

const noop = () => {};
const blank = {
  name: "",
  phone: "",
  email: "",
  province: "",
  city: "",
  address: "",
};
const base = {
  customer: blank,
  setCustomer: vi.fn(),
  countryEligible: true,
  locationsFailed: false,
  loading: false,
  provinces: [],
  cities: [],
  consentAccepted: false,
  setConsentAccepted: noop,
  handleClose: noop,
  handleBack: noop,
  handlePayment: noop,
  error: null,
  eligibilityStatus: null,
};
const addressNote = /can only deliver this order if you add one/i;
const noContactNote = /not be able to deliver this order or reach you/i;

// Details stay optional, so the prompt informs and never blocks.
describe("CartDetailsStep: the delivery address prompt", () => {
  it("tells a delivery buyer the seller needs an address, without blocking payment", () => {
    render(
      <CartDetailsStep
        {...base}
        customer={{ ...blank, email: "amina@example.test" }}
        consentAccepted
      />,
    );

    expect(screen.getByText(addressNote)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /pay & confirm/i }),
    ).toBeEnabled();
  });

  it("says more when there is no way to reach the buyer either", () => {
    render(<CartDetailsStep {...base} />);

    expect(screen.getByText(noContactNote)).toBeInTheDocument();
    expect(screen.queryByText(addressNote)).not.toBeInTheDocument();
  });

  it("keeps only the address line once a phone or email was given", () => {
    render(
      <CartDetailsStep
        {...base}
        customer={{ ...blank, phone: "0700000000" }}
      />,
    );

    expect(screen.getByText(addressNote)).toBeInTheDocument();
    expect(screen.queryByText(noContactNote)).not.toBeInTheDocument();
  });

  it("goes away once an address is entered", () => {
    render(
      <CartDetailsStep
        {...base}
        customer={{ ...blank, address: "12 Kimathi Street" }}
      />,
    );

    expect(screen.queryByText(addressNote)).not.toBeInTheDocument();
    expect(screen.queryByText(noContactNote)).not.toBeInTheDocument();
  });

  it("is not shown for food orders or tickets, which are not delivered", () => {
    const { rerender } = render(<CartDetailsStep {...base} quickOrder />);
    expect(screen.queryByText(addressNote)).not.toBeInTheDocument();
    expect(screen.queryByText(noContactNote)).not.toBeInTheDocument();

    rerender(<CartDetailsStep {...base} attendanceOnly />);
    expect(screen.queryByText(addressNote)).not.toBeInTheDocument();
    expect(screen.queryByText(noContactNote)).not.toBeInTheDocument();
  });

  it("explains when saved checkout details could not be loaded", () => {
    render(<CartDetailsStep {...base} deliveryProfileLoadError />);

    expect(
      screen.getByText(/saved delivery details could not be loaded/i),
    ).toBeInTheDocument();
  });

  it("shows a progress bar while saved checkout details are loading", () => {
    render(<CartDetailsStep {...base} deliveryProfileLoading />);

    expect(
      screen.getByRole("progressbar", {
        name: "Loading your saved checkout details…",
      }),
    ).toBeInTheDocument();
  });

  it("groups delivery inputs into contact and address sections", () => {
    render(<CartDetailsStep {...base} />);

    expect(screen.getByText("Contact details")).toBeInTheDocument();
    expect(screen.getByText("Delivery address")).toBeInTheDocument();
  });
});
