import { z } from "zod/mini";
import { makeRequest } from "../makeRequest";

const reviewSchema = z.object({
  id: z.string(),
  rating: z.number().check(z.int()).check(z.gte(1)).check(z.lte(5)),
  comment: z.nullable(z.string()),
  createdAt: z.string(),
  updatedAt: z.string(),
  user: z.optional(z.object({ username: z.string() })),
});

export type ProductReview = z.infer<typeof reviewSchema>;

const reviewListSchema = z.object({
  reviews: z.array(reviewSchema),
  averageRating: z.nullable(z.number()),
  totalCount: z.number().check(z.int()).check(z.nonnegative()),
});

export type ProductReviewList = z.infer<typeof reviewListSchema>;

export async function fetchProductReviews(
  productId: string | number,
): Promise<ProductReviewList> {
  const { data } = await makeRequest.get(`/products/${productId}/reviews`);
  return reviewListSchema.parse(data.data);
}

export async function fetchMyProductReview(
  productId: string | number,
): Promise<ProductReview | null> {
  const { data } = await makeRequest.get(`/products/${productId}/reviews/mine`);
  return z.nullable(reviewSchema).parse(data.data);
}

export async function saveProductReview(
  productId: string | number,
  review: { rating: number; comment: string },
): Promise<ProductReview> {
  const { data } = await makeRequest.post(
    `/products/${productId}/reviews`,
    review,
  );
  return reviewSchema.parse(data.data);
}

export async function deleteMyProductReview(
  productId: string | number,
): Promise<void> {
  await makeRequest.delete(`/products/${productId}/reviews`);
}
