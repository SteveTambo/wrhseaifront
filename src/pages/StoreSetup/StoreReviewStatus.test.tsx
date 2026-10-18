import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import StoreReviewStatus, { reviewStateOf } from "./StoreReviewStatus";

type StatusProps = React.ComponentProps<typeof StoreReviewStatus>;

const renderStatus = (
  store: StatusProps["store"],
  props: Partial<StatusProps> = {},
) =>
  render(
    <MemoryRouter>
      <StoreReviewStatus store={store} {...props} />
    </MemoryRouter>,
  );

describe("reviewStateOf", () => {
  it("follows wrhseapi's review rules", () => {
    expect(reviewStateOf(null)).toBeNull();
    expect(reviewStateOf({ status: "PENDING", isPublic: true })).toBe(
      "pending",
    );
    expect(reviewStateOf({ status: "APPROVED", isPublic: true })).toBe(
      "approved",
    );
    expect(reviewStateOf({ status: "APPROVED", isPublic: false })).toBe(
      "private",
    );
    // An admin rejection must still block setup, even if the store was private
    // when it was suspended. Recovery returns APPROVED/private instead.
    expect(reviewStateOf({ status: "REJECTED", isPublic: false })).toBe(
      "rejected",
    );
    expect(reviewStateOf({ status: "BLOCKED", isPublic: false })).toBe(
      "blocked",
    );
  });
});

describe("StoreReviewStatus", () => {
  it("shows a pending store as under review, with that step current", () => {
    renderStatus({ status: "PENDING", isPublic: true });
    expect(
      screen.getByText("Under review", { selector: "strong" }),
    ).toBeInTheDocument();
    const tracker = screen.getByRole("list");
    const current = within(tracker)
      .getAllByRole("listitem")
      .find((li) => li.getAttribute("aria-current") === "step");
    expect(current).toHaveTextContent("Under review");
  });

  it("shows an approved public store as live, with when it was approved", () => {
    renderStatus({
      status: "APPROVED",
      isPublic: true,
      reviewedAt: "2026-09-15T10:00:00Z",
    });
    expect(screen.getByText("Live on the marketplace")).toBeInTheDocument();
    expect(screen.getByText(/^Approved .*2026\./)).toBeInTheDocument();
  });

  it("shows a rejected store's reason and a way to reach support", () => {
    renderStatus({
      status: "REJECTED",
      isPublic: true,
      reviewNote: "Logo is a copyrighted brand.",
    });
    expect(
      screen.getByText("Not approved", { selector: "strong" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Logo is a copyrighted brand."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Contact support" }),
    ).toHaveAttribute("href", "/contact");
  });

  it("gives a private store no review tracker", () => {
    renderStatus({ status: "APPROVED", isPublic: false });
    expect(screen.getByText("Private store")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("has a one-line compact version that links to the details", () => {
    renderStatus({ status: "PENDING", isPublic: true }, { compact: true });
    expect(screen.getByText("Your store is under review")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Details" })).toHaveAttribute(
      "href",
      "/account/store/profile",
    );
  });

  it("uses the review team's note as the compact rejection line", () => {
    renderStatus(
      {
        status: "REJECTED",
        isPublic: true,
        reviewNote: "Suspended after reports.",
      },
      { compact: true },
    );
    expect(screen.getByText("Suspended after reports.")).toBeInTheDocument();
  });

  it("renders nothing before there is a store", () => {
    const { container } = renderStatus(null);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows a blocked store as blocked without a review tracker", () => {
    renderStatus({
      status: "BLOCKED",
      isPublic: false,
      reviewNote: "Policy breach.",
    });
    expect(
      screen.getByText("Store blocked", { selector: "strong" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/This store has been blocked by the WRHSE team/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
