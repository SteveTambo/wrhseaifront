import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import i18n from "../../i18n";
import {
  deleteMyProductReview,
  fetchMyProductReview,
  fetchProductReviews,
  saveProductReview,
} from "../../api/productReviewsApi";
import type { ProductReview } from "../../api/productReviewsApi";
import { showToast } from "../../lib/toastStore";

interface ReviewUser {
  username?: string;
}

function messageFromError(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null || !("response" in error)) {
    return undefined;
  }
  const response = error.response;
  if (
    typeof response !== "object" ||
    response === null ||
    !("data" in response)
  ) {
    return undefined;
  }
  const data = response.data;
  if (typeof data !== "object" || data === null || !("message" in data)) {
    return undefined;
  }
  return typeof data.message === "string" ? data.message : undefined;
}

export function useProductReviews(
  productId: string | number,
  user: ReviewUser | null,
  hydrated: boolean,
) {
  const [reviewList, setReviewList] = useState<{
    reviews: ProductReview[];
    averageRating: number | null;
    totalCount: number;
  }>({ reviews: [], averageRating: null, totalCount: 0 });
  const [myReview, setMyReview] = useState<ProductReview | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [formError, setFormError] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    if (!hydrated) return undefined;
    let active = true;
    setLoading(true);
    setLoadFailed(false);
    Promise.all([
      fetchProductReviews(productId),
      user ? fetchMyProductReview(productId).catch(() => null) : null,
    ])
      .then(([reviews, mine]) => {
        if (!active) return;
        setReviewList(reviews);
        setMyReview(mine);
        setRating(mine?.rating ?? 0);
        setComment(mine?.comment ?? "");
      })
      .catch(() => {
        if (active) setLoadFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [hydrated, productId, user, reloadKey]);

  const submit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!rating) {
        const error = i18n.t("reviews.errors.ratingRequired");
        setFormError(error);
        showToast(error, "error", 5000);
        return;
      }
      setSaving(true);
      setFormError("");
      try {
        const saved = await saveProductReview(productId, {
          rating,
          comment: comment.trim(),
        });
        setMyReview(saved);
        setRating(saved.rating);
        setComment(saved.comment ?? "");
        setIsEditing(false);
        showToast(
          myReview
            ? i18n.t("reviews.toasts.updated")
            : i18n.t("reviews.toasts.thanks"),
          "success",
        );
        setReloadKey((key) => key + 1);
      } catch (error) {
        setFormError(
          messageFromError(error) || i18n.t("reviews.errors.saveFailed"),
        );
      } finally {
        setSaving(false);
      }
    },
    [comment, myReview, productId, rating],
  );

  const cancelEdit = useCallback(() => {
    setRating(myReview?.rating ?? 0);
    setComment(myReview?.comment ?? "");
    setFormError("");
    setIsEditing(false);
  }, [myReview]);

  const confirmReviewDelete = useCallback(async () => {
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteMyProductReview(productId);
      setMyReview(null);
      setRating(0);
      setComment("");
      setIsEditing(false);
      setConfirmDelete(false);
      showToast(i18n.t("reviews.toasts.deleted"), "success");
      setReloadKey((key) => key + 1);
    } catch (error) {
      setDeleteError(
        messageFromError(error) || i18n.t("reviews.errors.deleteFailed"),
      );
    } finally {
      setDeleting(false);
    }
  }, [productId]);

  return {
    reviewList,
    myReview,
    loading,
    saving,
    rating,
    setRating,
    comment,
    setComment,
    formError,
    loadFailed,
    reload: () => setReloadKey((key) => key + 1),
    isEditing,
    setIsEditing,
    confirmDelete,
    setConfirmDelete,
    deleting,
    deleteError,
    clearDeleteError: () => setDeleteError(""),
    submit,
    cancelEdit,
    confirmReviewDelete,
  };
}
