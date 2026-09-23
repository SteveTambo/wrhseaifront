import { z } from "zod";
import { makeRequest } from "../makeRequest";

const reviewSchema = z.object({
  id: z.string(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  user: z.object({ username: z.string() }).optional(),
});

export type ProductReview = z.infer<typeof reviewSchema>;

const reviewListSchema = z.object({
  reviews: z.array(reviewSchema),
  averageRating: z.number().nullable(),
  totalCount: z.number().int().nonnegative(),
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
  return reviewSchema.nullable().parse(data.data);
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
