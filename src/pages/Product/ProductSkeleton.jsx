import React from "react";
import Skeleton from "react-loading-skeleton";

// Loading placeholder for the single product page — reuses Product.scss's
// own .left/.images/.mainImg/.right classes (see Product.jsx's real
// layout) so it inherits the exact same sizing/responsive rules with no
// skeleton-specific CSS of its own.
const ProductSkeleton = () => (
  <>
    <div className="left">
      <div className="images">
        <Skeleton height={150} className="productThumbnailSkeleton" />
        <Skeleton height={150} />
      </div>
      <div className="mainImg">
        <Skeleton height={500} />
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
