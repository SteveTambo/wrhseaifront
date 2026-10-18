import React from "react";
import Skeleton from "react-loading-skeleton";

// Loading placeholder using Product.scss's layout classes.
const ProductSkeleton = () => (
  <>
    <div className="left">
      <div className="images">
        <Skeleton height={150} className="productThumbnailSkeleton" />
        <Skeleton height={150} />
      </div>
      <div className="mainImg">
        <div className="productHeroFrame" aria-hidden="true">
          <Skeleton className="productHeroSkeleton" height="100%" />
        </div>
      </div>
    </div>

    <div className="right">
      <h1>
        <Skeleton width="70%" />
      </h1>
      <Skeleton width={140} height={14} />
      <span className="price">
        <Skeleton width={110} height={26} />
      </span>
      <p>
        <Skeleton count={3} />
      </p>
      <Skeleton width={200} height={48} />
      <div className="info">
        <Skeleton width={160} />
        <Skeleton width={180} />
      </div>
    </div>
  </>
);

export default ProductSkeleton;
