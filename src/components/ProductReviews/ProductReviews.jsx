// @ts-nocheck
import React from "react";
import { Link } from "react-router-dom";
import useHydratedAuth from "../../hooks/useHydratedAuth";
import {
  fetchMyProductReview,
  fetchProductReviews,
  saveProductReview,
  deleteMyProductReview,
} from "../../api/productReviewsApi";
import { showToast } from "../../lib/toastStore";
import StarIcon from "@mui/icons-material/Star";
import StarBorderIcon from "@mui/icons-material/StarBorder";
import SendIcon from "@mui/icons-material/Send";
import RateReviewOutlinedIcon from "@mui/icons-material/RateReviewOutlined";
import CloudOffOutlinedIcon from "@mui/icons-material/CloudOffOutlined";
import ReplayIcon from "@mui/icons-material/Replay";
import CircularProgress from "@mui/material/CircularProgress";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import CloseIcon from "@mui/icons-material/Close";
import "./ProductReviews.scss";

const DATE_FORMAT = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
});

const formatDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : DATE_FORMAT.format(date);
};

function Stars({ value, interactive = false, onChange }) {
  return (
    <div
      className={`productReviewStars${interactive ? " isInteractive" : ""}`}
      role={interactive ? "radiogroup" : "img"}
      aria-label={interactive ? "Choose a rating" : `${value} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((star) =>
        interactive ? (
          <button
            type="button"
            key={star}
            role="radio"
            aria-checked={value === star}
            aria-label={`${star} ${star === 1 ? "star" : "stars"}`}
            onClick={() => onChange(star)}
          >
            {star <= value ? <StarIcon /> : <StarBorderIcon />}
          </button>
        ) : star <= Math.round(value) ? (
          <StarIcon key={star} />
        ) : (
          <StarBorderIcon key={star} />
        ),
      )}
    </div>
  );
}

export default function ProductReviews({ productId }) {
  const { hydrated, user } = useHydratedAuth();
  const [reviewList, setReviewList] = React.useState({
    reviews: [],
    averageRating: null,
    totalCount: 0,
  });
  const [myReview, setMyReview] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [rating, setRating] = React.useState(0);
  const [comment, setComment] = React.useState("");
  const [formError, setFormError] = React.useState("");
  const [loadFailed, setLoadFailed] = React.useState(false);
  const [reloadKey, setReloadKey] = React.useState(0);
  const [isEditing, setIsEditing] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState("");

  React.useEffect(() => {
    if (!hydrated) return undefined;
    let active = true;
    setLoading(true);
    setLoadFailed(false);
    Promise.all([
      fetchProductReviews(productId),
      user
        ? fetchMyProductReview(productId).catch(() => null)
        : Promise.resolve(null),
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

  const submit = async (event) => {
    event.preventDefault();
    if (!rating) {
      setFormError("Choose a star rating before submitting.");
      showToast("Choose a star rating before submitting.", "error", 5000);
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const savedReview = await saveProductReview(productId, {
        rating,
        comment: comment.trim(),
      });
      setMyReview(savedReview);
      setRating(savedReview.rating);
      setComment(savedReview.comment ?? "");
      setIsEditing(false);
      showToast(
        myReview ? "Your review was updated." : "Thanks for your review!",
        "success",
      );
      setReloadKey((key) => key + 1);
    } catch (e) {
      setFormError(
        e?.response?.data?.message ||
          "Your review couldn’t be saved. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  const cancelEdit = () => {
    setRating(myReview?.rating ?? 0);
    setComment(myReview?.comment ?? "");
    setFormError("");
    setIsEditing(false);
  };

  const confirmReviewDelete = async () => {
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteMyProductReview(productId);
      setMyReview(null);
      setRating(0);
      setComment("");
      setIsEditing(false);
      setConfirmDelete(false);
      showToast("Your review was deleted.", "success");
      setReloadKey((key) => key + 1);
    } catch (e) {
      setDeleteError(
        e?.response?.data?.message ||
          "Your review couldn’t be deleted. Please try again.",
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="productReviews" aria-labelledby="product-reviews-title">
      <div className="productReviewsHeading">
        <div>
          <p className="productReviewsEyebrow">SHOPPER FEEDBACK</p>
          <h2 id="product-reviews-title">Reviews</h2>
        </div>
        {!loading && reviewList.totalCount > 0 && (
          <div
            className="productReviewsSummary"
            aria-label="Average product rating"
          >
            <Stars value={reviewList.averageRating ?? 0} />
            <strong>{reviewList.averageRating?.toFixed(1)}</strong>
            <span>({reviewList.totalCount})</span>
          </div>
        )}
      </div>

      {user ? (
        !myReview || isEditing ? (
          <form className="productReviewForm" onSubmit={submit}>
            <div className="productReviewFormIntro">
              <strong>
                {myReview ? "Update your review" : "Share your experience"}
              </strong>
              <span>
                Your review will appear publicly as @
                {user.username || "your account"}.
              </span>
            </div>
            <span className="productReviewRatingLabel">Your rating</span>
            <Stars value={rating} interactive onChange={setRating} />
            <label
              className="productReviewCommentLabel"
              htmlFor={`review-comment-${productId}`}
            >
              Review <span>Optional</span>
            </label>
            <textarea
              id={`review-comment-${productId}`}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              maxLength={2000}
              placeholder="What did you think about this product?"
              rows={3}
            />
            {formError && (
              <div className="productReviewError" role="alert">
                <CloudOffOutlinedIcon fontSize="small" />
                <span>{formError}</span>
              </div>
            )}
            <div className="productReviewFormFooter">
              <span>{comment.length}/2000</span>
              <div className="productReviewFormActions">
                {myReview && (
                  <button
                    type="button"
                    className="productReviewCancelEdit"
                    onClick={cancelEdit}
                    disabled={saving}
                  >
                    <CloseIcon fontSize="small" /> Cancel
                  </button>
                )}
                <button type="submit" disabled={saving || loading || !rating}>
                  {saving ? (
                    <CircularProgress
                      className="productReviewSpinner"
                      size={17}
                      thickness={5}
                      aria-label="Saving review"
                    />
                  ) : (
                    <SendIcon fontSize="small" />
                  )}
                  {myReview ? "Update review" : "Post review"}
                </button>
              </div>
            </div>
          </form>
        ) : null
      ) : (
        <div className="productReviewLogin">
          <p>Have you tried this product? Sign in to leave a review.</p>
          <Link to="/login">Sign in</Link>
        </div>
      )}

      <div className="productReviewList" aria-live="polite">
        {loading ? (
          <div
            className="productReviewSkeletons"
            role="status"
            aria-label="Loading reviews"
          >
            {[1, 2].map((item) => (
              <div
                className="productReviewSkeleton"
                key={item}
                aria-hidden="true"
              >
                <span className="skeletonAvatar" />
                <span className="skeletonLines">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="skeletonStars" />
              </div>
            ))}
          </div>
        ) : loadFailed ? (
          <div
            className="productReviewState productReviewState--error"
            role="alert"
          >
            <span className="productReviewStateIcon">
              <CloudOffOutlinedIcon />
            </span>
            <div>
              <strong>Reviews unavailable</strong>
              <span>We couldn’t reach the reviews right now.</span>
            </div>
            <button
              type="button"
              aria-label="Try loading reviews again"
              onClick={() => setReloadKey((key) => key + 1)}
            >
              <ReplayIcon />
            </button>
          </div>
        ) : reviewList.reviews.length === 0 ? (
          <div className="productReviewState productReviewState--empty">
            <span className="productReviewEmptyGraphic" aria-hidden="true">
              <RateReviewOutlinedIcon />
              <StarIcon />
            </span>
            <strong>No reviews yet</strong>
            <span>Be the first to share your experience.</span>
          </div>
        ) : (
          reviewList.reviews.map((review) => (
            <article className="productReviewCard" key={review.id}>
              <div className="productReviewCardTop">
                <Stars value={review.rating} />
                <div className="productReviewAuthor">
                  <strong>@{review.user?.username || "Shopper"}</strong>
                  <time dateTime={review.createdAt}>
                    {formatDate(review.createdAt)}
                  </time>
                </div>
              </div>
              {review.comment && <p>{review.comment}</p>}
              {user && myReview?.id === review.id && (
                <div className="productReviewActions">
                  {confirmDelete ? (
                    <>
                      <span>Delete your review?</span>
                      <button
                        type="button"
                        className="productReviewKeepButton"
                        onClick={() => {
                          setConfirmDelete(false);
                          setDeleteError("");
                        }}
                        disabled={deleting}
                      >
                        Keep it
                      </button>
                      <button
                        type="button"
                        className="productReviewDeleteButton"
                        onClick={confirmReviewDelete}
                        disabled={deleting}
                      >
                        {deleting ? (
                          <CircularProgress
                            size={15}
                            aria-label="Deleting review"
                          />
                        ) : (
                          <DeleteOutlineIcon fontSize="small" />
                        )}
                        Confirm delete
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setIsEditing(true);
                          setConfirmDelete(false);
                          setDeleteError("");
                        }}
                      >
                        <EditOutlinedIcon fontSize="small" /> Edit
                      </button>
                      <button
                        type="button"
                        className="productReviewDeleteButton"
                        onClick={() => setConfirmDelete(true)}
                      >
                        <DeleteOutlineIcon fontSize="small" /> Delete
                      </button>
                    </>
                  )}
                  {deleteError && (
                    <span className="productReviewDeleteError" role="alert">
                      {deleteError}
                    </span>
                  )}
                </div>
              )}
            </article>
          ))
        )}
      </div>
    </section>
  );
}
