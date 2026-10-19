import CloudOffOutlinedIcon from "@mui/icons-material/CloudOffOutlined";
import { useTranslation } from "../../i18n";
import RateReviewOutlinedIcon from "@mui/icons-material/RateReviewOutlined";
import ReplayIcon from "@mui/icons-material/Replay";
import StarIcon from "@mui/icons-material/Star";
import ProductReviewCard from "./ProductReviewCard";
import type {
  ProductReview,
  ProductReviewList as ReviewListData,
} from "../../api/productReviewsApi";

interface Props {
  loading: boolean;
  loadFailed: boolean;
  reviewList: ReviewListData;
  myReview: ProductReview | null;
  confirmDelete: boolean;
  deleting: boolean;
  deleteError: string;
  onReload: () => void;
  onSetConfirmDelete: (value: boolean) => void;
  onClearDeleteError: () => void;
  onEdit: () => void;
  onConfirmDelete: () => void;
}

export default function ProductReviewList(props: Props) {
  const {
    loading,
    loadFailed,
    reviewList,
    myReview,
    confirmDelete,
    deleting,
    deleteError,
    onReload,
    onSetConfirmDelete,
    onClearDeleteError,
    onEdit,
    onConfirmDelete,
  } = props;
  const { t } = useTranslation();

  return (
    <div className="productReviewList" aria-live="polite">
      {loading ? (
        <div
          className="productReviewSkeletons"
          role="status"
          aria-label={t("reviews.loadingLabel")}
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
            <strong>{t("reviews.unavailable")}</strong>
            <span>{t("reviews.unreachable")}</span>
          </div>
          <button
            type="button"
            aria-label={t("reviews.tryAgain")}
            onClick={onReload}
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
          <strong>{t("reviews.none")}</strong>
          <span>{t("reviews.beFirst")}</span>
        </div>
      ) : (
        reviewList.reviews.map((review) => (
          <ProductReviewCard
            key={review.id}
            review={review}
            isOwnReview={myReview?.id === review.id}
            confirmDelete={confirmDelete}
            deleting={deleting}
            deleteError={deleteError}
            onConfirmDelete={onConfirmDelete}
            onCancelDelete={() => {
              onSetConfirmDelete(false);
              onClearDeleteError();
            }}
            onEdit={onEdit}
            onRequestDelete={() => onSetConfirmDelete(true)}
          />
        ))
      )}
    </div>
  );
}
