import CloudOffOutlinedIcon from "@mui/icons-material/CloudOffOutlined";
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

  return (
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
          <strong>No reviews yet</strong>
          <span>Be the first to share your experience.</span>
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
