import CircularProgress from "@mui/material/CircularProgress";
import { useTranslation } from "../../i18n";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import ProductReviewStars from "./ProductReviewStars";
import type { ProductReview } from "../../api/productReviewsApi";

const DATE_FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : DATE_FORMAT.format(date);
}

interface Props {
  review: ProductReview;
  isOwnReview: boolean;
  confirmDelete: boolean;
  deleting: boolean;
  deleteError: string;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
  onEdit: () => void;
  onRequestDelete: () => void;
}

export default function ProductReviewCard(props: Props) {
  const {
    review,
    isOwnReview,
    confirmDelete,
    deleting,
    deleteError,
    onConfirmDelete,
    onCancelDelete,
    onEdit,
    onRequestDelete,
  } = props;
  const { t } = useTranslation();

  return (
    <article className="productReviewCard" key={review.id}>
      <div className="productReviewCardTop">
        <ProductReviewStars value={review.rating} />
        <div className="productReviewAuthor">
          <strong>@{review.user?.username || t("reviews.anonymous")}</strong>
          <time dateTime={review.createdAt}>
            {formatDate(review.createdAt)}
          </time>
        </div>
      </div>
      {review.comment && <p>{review.comment}</p>}
      {isOwnReview && (
        <div className="productReviewActions">
          {confirmDelete ? (
            <>
              <span>{t("reviews.deleteConfirm")}</span>
              <button
                type="button"
                className="productReviewKeepButton"
                onClick={onCancelDelete}
                disabled={deleting}
              >
                {t("reviews.keepIt")}
              </button>
              <button
                type="button"
                className="productReviewDeleteButton"
                onClick={onConfirmDelete}
                disabled={deleting}
              >
                {deleting ? (
                  <CircularProgress
                    size={15}
                    aria-label={t("reviews.deletingLabel")}
                  />
                ) : (
                  <DeleteOutlineIcon fontSize="small" />
                )}
                {t("reviews.confirmDelete")}
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={onEdit}>
                <EditOutlinedIcon fontSize="small" /> {t("reviews.edit")}
              </button>
              <button
                type="button"
                className="productReviewDeleteButton"
                onClick={onRequestDelete}
              >
                <DeleteOutlineIcon fontSize="small" /> {t("reviews.delete")}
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
  );
}
