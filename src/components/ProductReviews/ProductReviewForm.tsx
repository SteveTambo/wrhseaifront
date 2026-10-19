import type { FormEvent } from "react";
import { useTranslation } from "../../i18n";
import CircularProgress from "@mui/material/CircularProgress";
import CloudOffOutlinedIcon from "@mui/icons-material/CloudOffOutlined";
import CloseIcon from "@mui/icons-material/Close";
import SendIcon from "@mui/icons-material/Send";
import ProductReviewStars from "./ProductReviewStars";

interface Props {
  productId: string | number;
  username?: string;
  existingReview: boolean;
  comment: string;
  rating: number;
  saving: boolean;
  loading: boolean;
  formError: string;
  onCommentChange: (value: string) => void;
  onRatingChange: (value: number) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
}

export default function ProductReviewForm(props: Props) {
  const {
    productId,
    username,
    existingReview,
    comment,
    rating,
    saving,
    loading,
    formError,
    onCommentChange,
    onRatingChange,
    onSubmit,
    onCancel,
  } = props;
  const { t } = useTranslation();

  return (
    <form className="productReviewForm" onSubmit={onSubmit}>
      <div className="productReviewFormIntro">
        <strong>
          {existingReview ? t("reviews.update") : t("reviews.share")}
        </strong>
        <span>
          {t("reviews.publicAs", {
            username: username || t("reviews.yourAccount"),
          })}
        </span>
      </div>
      <span className="productReviewRatingLabel">
        {t("reviews.yourRating")}
      </span>
      <ProductReviewStars
        value={rating}
        interactive
        onChange={onRatingChange}
      />
      <label
        className="productReviewCommentLabel"
        htmlFor={`review-comment-${productId}`}
      >
        {t("reviews.reviewLabel")} <span>{t("reviews.optional")}</span>
      </label>
      <textarea
        id={`review-comment-${productId}`}
        value={comment}
        onChange={(event) => onCommentChange(event.target.value)}
        maxLength={2000}
        placeholder={t("reviews.commentPlaceholder")}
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
          {existingReview && (
            <button
              type="button"
              className="productReviewCancelEdit"
              onClick={onCancel}
              disabled={saving}
            >
              <CloseIcon fontSize="small" /> {t("reviews.cancel")}
            </button>
          )}
          <button type="submit" disabled={saving || loading || !rating}>
            {saving ? (
              <CircularProgress
                className="productReviewSpinner"
                size={17}
                thickness={5}
                aria-label={t("reviews.savingLabel")}
              />
            ) : (
              <SendIcon fontSize="small" />
            )}
            {existingReview
              ? t("reviews.updateReview")
              : t("reviews.postReview")}
          </button>
        </div>
      </div>
    </form>
  );
}
