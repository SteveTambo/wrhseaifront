// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Verify from "./Verify";

function renderVerify(path, variant) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/verify/:code" element={<Verify variant={variant} />} />
        <Route path="/collect/:code" element={<Verify variant={variant} />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Verify", () => {
  it("carries a ticket code to the authenticated admission screen without redeeming it", () => {
    renderVerify("/verify/a code/?date=2026-10-01");

    expect(
      screen.getByRole("heading", { name: "Admission ticket" }),
    ).toBeInTheDocument();
    expect(screen.getByText("a code")).toBeInTheDocument();
    expect(screen.getByText(/Event date:/)).toHaveTextContent("2026");
    expect(
      screen.getByRole("link", { name: "Admit this ticket" }),
    ).toHaveAttribute("href", "/account/store/tickets?code=a%20code");
  });

  it("uses collection language and the orders route for receipts", () => {
    renderVerify("/collect/order-42?date=2026-10-01", "order");

    expect(
      screen.getByRole("heading", { name: "Order collection" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Event date:/)).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Mark this order collected" }),
    ).toHaveAttribute("href", "/account/store/orders?code=order-42");
  });

  it("uses ticket copy when an unknown variant reaches the component", () => {
    renderVerify("/verify/ticket-1", "unexpected");
    expect(
      screen.getByRole("heading", { name: "Admission ticket" }),
    ).toBeInTheDocument();
  });
});
