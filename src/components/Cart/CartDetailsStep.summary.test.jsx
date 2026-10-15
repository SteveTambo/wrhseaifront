import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import CartDetailsStep from "./CartDetailsStep";
import CinemaScreening from "../CinemaScreening/CinemaScreening";

const noop = () => {};
const base = {
  customer: {
    name: "",
    phone: "",
    email: "",
    province: "",
    city: "",
    address: "",
  },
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
const cinema = {
  id: "s1",
  movieTitle: "Midnight Reel",
  auditorium: "Screen 5",
  venueAddress: "Westlands Road, Nairobi",
  timezone: "Africa/Nairobi",
  startsAt: "2030-01-01T11:00:00.000Z",
  endsAt: "2030-01-01T13:00:00.000Z",
  salesCloseAt: "2030-01-01T10:45:00.000Z",
  admissionOpensAt: "2030-01-01T10:15:00.000Z",
  admissionClosesAt: "2030-01-01T11:30:00.000Z",
};

describe("CartDetailsStep: the cinema summary", () => {
  it("sits under the dialog header, inside its padded content, not above it", () => {
    const { container } = render(
      <CartDetailsStep
        {...base}
        attendanceOnly
        summary={
          <div className="cinemaCheckoutSummary">
            <CinemaScreening cinema={cinema} />
          </div>
        }
      />,
    );
    const header = /** @type {HTMLElement} */ (
      container.querySelector(".paymentDialogHeader")
    );
    const content = /** @type {HTMLElement} */ (
      container.querySelector(".paymentDialogContent")
    );
    const summary = /** @type {HTMLElement} */ (
      container.querySelector(".cinemaCheckoutSummary")
    );

    expect(screen.getByText("Attendee Details")).toBeInTheDocument();
    expect(summary).not.toBeNull();
    expect(content).toContainElement(summary);
    expect(header).not.toContainElement(summary);
    // Header first, then the summary, in document order.
    expect(
      header.compareDocumentPosition(summary) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(summary).toHaveTextContent("Midnight Reel");
    expect(summary).toHaveTextContent("Screen 5");
  });

  it("is absent when there is no summary (a delivery order)", () => {
    const { container } = render(<CartDetailsStep {...base} />);
    expect(container.querySelector(".cinemaCheckoutSummary")).toBeNull();
    expect(screen.getByText("Delivery Details")).toBeInTheDocument();
  });

  it("shows the compact contact form for a food order", () => {
    render(
      <CartDetailsStep
        {...base}
        quickOrder
        summary={<div>2 × Ugali and stew</div>}
      />,
    );

    expect(screen.getByText("Order Details")).toBeInTheDocument();
    expect(screen.getByText("2 × Ugali and stew")).toBeInTheDocument();
    expect(screen.getByLabelText("Full Name")).toBeInTheDocument();
    expect(screen.getByLabelText("Phone Number")).toBeInTheDocument();
    expect(screen.getByLabelText("Email Address")).toBeInTheDocument();
    expect(screen.queryByLabelText("Province / State")).toBeNull();
    expect(screen.queryByLabelText("City / Town")).toBeNull();
    expect(screen.queryByLabelText("Street Address")).toBeNull();
  });
});
