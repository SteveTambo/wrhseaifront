import { Link } from "react-router-dom";
import { useTranslation } from "../../i18n";
import useHydratedAuth from "../../hooks/useHydratedAuth";
import ProductReviewStars from "./ProductReviewStars";
import ProductReviewForm from "./ProductReviewForm";
import ProductReviewList from "./ProductReviewList";
import { useProductReviews } from "./useProductReviews";
import "./ProductReviews.scss";

interface Props {
  productId: string | number;
}

export default function ProductReviews({ productId }: Props) {
  const { t } = useTranslation();
  const { hydrated, user } = useHydratedAuth();
  const reviews = useProductReviews(productId, user, hydrated);
  const {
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
    reload,
    isEditing,
    setIsEditing,
    confirmDelete,
    setConfirmDelete,
    deleting,
    deleteError,
    clearDeleteError,
    submit,
    cancelEdit,
    confirmReviewDelete,
  } = reviews;

  return (
    <section className="productReviews" aria-labelledby="product-reviews-title">
      <div className="productReviewsHeading">
        <div>
          <p className="productReviewsEyebrow">{t("reviews.eyebrow")}</p>
          <h2 id="product-reviews-title">{t("reviews.title")}</h2>
        </div>
        {!loading && reviewList.totalCount > 0 && (
          <div
            className="productReviewsSummary"
            aria-label={t("reviews.averageLabel")}
          >
            <ProductReviewStars value={reviewList.averageRating ?? 0} />
            <strong>{reviewList.averageRating?.toFixed(1)}</strong>
            <span>({reviewList.totalCount})</span>
          </div>
        )}
      </div>

      {user ? (
        (!myReview || isEditing) && (
          <ProductReviewForm
            productId={productId}
            username={user.username}
            existingReview={Boolean(myReview)}
            comment={comment}
            rating={rating}
            saving={saving}
            loading={loading}
            formError={formError}
            onCommentChange={setComment}
            onRatingChange={setRating}
            onSubmit={submit}
            onCancel={cancelEdit}
          />
        )
      ) : (
        <div className="productReviewLogin">
          <p>{t("reviews.signInPrompt")}</p>
          <Link to="/login">{t("reviews.signIn")}</Link>
        </div>
      )}

      <ProductReviewList
        loading={loading}
        loadFailed={loadFailed}
        reviewList={reviewList}
        myReview={myReview}
        confirmDelete={confirmDelete}
        deleting={deleting}
        deleteError={deleteError}
        onReload={reload}
        onSetConfirmDelete={setConfirmDelete}
        onClearDeleteError={clearDeleteError}
        onEdit={() => {
          setIsEditing(true);
          setConfirmDelete(false);
          clearDeleteError();
        }}
        onConfirmDelete={confirmReviewDelete}
      />
    </section>
  );
}
