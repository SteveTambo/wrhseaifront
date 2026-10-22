import { beforeEach, describe, expect, it, vi } from "vitest";

const { request } = vi.hoisted(() => ({
  request: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
}));
vi.mock("../makeRequest", () => ({ makeRequest: request }));

import {
  deleteMyProductReview,
  fetchMyProductReview,
  fetchProductReviews,
  saveProductReview,
} from "./productReviewsApi";

const review = {
  id: "r1",
  rating: 4,
  comment: "Good",
  createdAt: "2026-10-01T00:00:00Z",
  updatedAt: "2026-10-01T00:00:00Z",
  user: { username: "ada" },
};

describe("productReviewsApi", () => {
  beforeEach(() => vi.clearAllMocks());

  it("reads a product's reviews and rejects a malformed response", async () => {
    request.get.mockResolvedValueOnce({
      data: { data: { reviews: [review], averageRating: 4, totalCount: 1 } },
    });
    await expect(fetchProductReviews(7)).resolves.toEqual({
      reviews: [review],
      averageRating: 4,
      totalCount: 1,
    });
    expect(request.get).toHaveBeenCalledWith("/products/7/reviews");

    request.get.mockResolvedValueOnce({
      data: { data: { reviews: [{ ...review, rating: 9 }] } },
    });
    await expect(fetchProductReviews(7)).rejects.toThrow();
  });

  it("returns null when the buyer has not reviewed the product", async () => {
    request.get.mockResolvedValueOnce({ data: { data: null } });
    await expect(fetchMyProductReview("7")).resolves.toBeNull();
    expect(request.get).toHaveBeenCalledWith("/products/7/reviews/mine");
  });

  it("saves and deletes the buyer's own review", async () => {
    request.post.mockResolvedValueOnce({ data: { data: review } });
    await expect(
      saveProductReview(7, { rating: 4, comment: "Good" }),
    ).resolves.toEqual(review);
    expect(request.post).toHaveBeenCalledWith("/products/7/reviews", {
      rating: 4,
      comment: "Good",
    });
    request.delete.mockResolvedValueOnce({});
    await deleteMyProductReview(7);
    expect(request.delete).toHaveBeenCalledWith("/products/7/reviews");
  });
});
