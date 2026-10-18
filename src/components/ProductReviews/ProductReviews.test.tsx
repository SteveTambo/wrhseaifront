import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

const mocks = vi.hoisted(() => ({
  fetchProductReviews: vi.fn(),
  fetchMyProductReview: vi.fn(),
  saveProductReview: vi.fn(),
  deleteMyProductReview: vi.fn(),
  showToast: vi.fn(),
  user: { username: "bryvvn" },
}));

vi.mock("react-redux", () => ({
  useSelector: () => mocks.user,
}));

vi.mock("../../api/productReviewsApi", () => ({
  fetchProductReviews: (productId: string | number) =>
    mocks.fetchProductReviews(productId),
  fetchMyProductReview: (productId: string | number) =>
    mocks.fetchMyProductReview(productId),
  saveProductReview: (
    productId: string | number,
    review: { rating: number; comment: string },
  ) => mocks.saveProductReview(productId, review),
  deleteMyProductReview: (productId: string | number) =>
    mocks.deleteMyProductReview(productId),
}));

vi.mock("../../lib/toastStore", () => ({
  showToast: (
    message: string,
    severity: "success" | "error" | "info" | "warning",
  ) => mocks.showToast(message, severity),
}));

import ProductReviews from "./ProductReviews";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.user = { username: "bryvvn" };
  mocks.fetchProductReviews.mockResolvedValue({
    reviews: [],
    averageRating: null,
    totalCount: 0,
  });
  mocks.fetchMyProductReview.mockResolvedValue(null);
  mocks.deleteMyProductReview.mockResolvedValue(undefined);
  mocks.saveProductReview.mockResolvedValue({
    id: "review-1",
    rating: 5,
    comment: "Exactly as expected",
    createdAt: "2026-09-20T00:00:00.000Z",
    updatedAt: "2026-09-20T00:00:00.000Z",
    user: { username: "bryvvn" },
  });
});

afterEach(() => vi.clearAllMocks());

describe("ProductReviews submission and recovery", () => {
  it("loads public reviews and submits a signed-in user's rating", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ProductReviews productId={42} />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/No reviews yet/)).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "5 stars" }));
    await user.type(
      screen.getByLabelText("Review Optional"),
      "Exactly as expected",
    );
    await user.click(screen.getByRole("button", { name: "Post review" }));

    await waitFor(() =>
      expect(mocks.saveProductReview).toHaveBeenCalledWith(42, {
        rating: 5,
        comment: "Exactly as expected",
      }),
    );
    expect(mocks.showToast).toHaveBeenCalledWith(
      "Thanks for your review!",
      "success",
    );
  });

  it("shows one illustrated failure state and retries the review request", async () => {
    const user = userEvent.setup();
    mocks.fetchProductReviews
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({
        reviews: [],
        averageRating: null,
        totalCount: 0,
      });

    render(
      <MemoryRouter>
        <ProductReviews productId={42} />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Reviews unavailable")).toBeInTheDocument();
    expect(
      screen.getAllByText("We couldn’t reach the reviews right now."),
    ).toHaveLength(1);
    await user.click(
      screen.getByRole("button", { name: "Try loading reviews again" }),
    );
    expect(await screen.findByText("No reviews yet")).toBeInTheDocument();
    expect(mocks.fetchProductReviews).toHaveBeenCalledTimes(2);
  });
});

describe("ProductReviews existing reviews", () => {
  it("renders each review's stars above its username", async () => {
    mocks.fetchProductReviews.mockResolvedValue({
      reviews: [
        {
          id: "review-1",
          rating: 5,
          comment: "Loved it",
          createdAt: "2026-09-23T00:00:00.000Z",
          updatedAt: "2026-09-23T00:00:00.000Z",
          user: { username: "newmvrki" },
        },
      ],
      averageRating: 5,
      totalCount: 1,
    });
    const { container } = render(
      <MemoryRouter>
        <ProductReviews productId={42} />
      </MemoryRouter>,
    );

    const username = await screen.findByText("@newmvrki");
    const header = container.querySelector(".productReviewCardTop");
    if (!header) throw new Error("Expected the review header.");
    expect(header.firstElementChild).toHaveClass("productReviewStars");
    expect(header.querySelector(".productReviewAuthor")).toContainElement(
      username,
    );
  });

  it("opens the existing review in edit mode and saves changes", async () => {
    const user = userEvent.setup();
    const ownReview = {
      id: "review-1",
      rating: 4,
      comment: "Loved it",
      createdAt: "2026-09-23T00:00:00.000Z",
      updatedAt: "2026-09-23T00:00:00.000Z",
      user: { username: "bryvvn" },
    };
    mocks.fetchProductReviews.mockResolvedValue({
      reviews: [ownReview],
      averageRating: 4,
      totalCount: 1,
    });
    mocks.fetchMyProductReview.mockResolvedValue(ownReview);

    render(
      <MemoryRouter>
        <ProductReviews productId={42} />
      </MemoryRouter>,
    );

    await screen.findByText("@bryvvn");
    expect(
      screen.queryByText(
        "Have you tried this product? Sign in to leave a review.",
      ),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Edit" }));
    const reviewField = screen.getByLabelText("Review Optional");
    expect(reviewField).toHaveValue("Loved it");
    await user.clear(reviewField);
    await user.type(reviewField, "Updated thoughts");
    await user.click(screen.getByRole("button", { name: "Update review" }));

    await waitFor(() =>
      expect(mocks.saveProductReview).toHaveBeenCalledWith(42, {
        rating: 4,
        comment: "Updated thoughts",
      }),
    );
  });

  it("requires confirmation before deleting the signed-in user's review", async () => {
    const user = userEvent.setup();
    const ownReview = {
      id: "review-1",
      rating: 4,
      comment: "Loved it",
      createdAt: "2026-09-23T00:00:00.000Z",
      updatedAt: "2026-09-23T00:00:00.000Z",
      user: { username: "bryvvn" },
    };
    mocks.fetchProductReviews.mockResolvedValue({
      reviews: [ownReview],
      averageRating: 4,
      totalCount: 1,
    });
    mocks.fetchMyProductReview.mockResolvedValue(ownReview);
    mocks.deleteMyProductReview.mockImplementation(async () => {
      mocks.fetchMyProductReview.mockResolvedValue(null);
    });

    render(
      <MemoryRouter>
        <ProductReviews productId={42} />
      </MemoryRouter>,
    );

    await screen.findByText("@bryvvn");
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(mocks.deleteMyProductReview).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Confirm delete" }));

    await waitFor(() =>
      expect(mocks.deleteMyProductReview).toHaveBeenCalledWith(42),
    );
    expect(mocks.showToast).toHaveBeenCalledWith(
      "Your review was deleted.",
      "success",
    );
  });
});
