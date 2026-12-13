import React from "react";
import Skeleton from "react-loading-skeleton";
import "./Card.scss";

const earlyImageFetchPriority = { fetchpriority: "high" };

// Loading placeholder that reuses Card's classes so sizes match.
const CardSkeleton = ({
  earlyAreaProductImage = false,
}: {
  earlyAreaProductImage?: boolean;
}) => (
  <div className="card">
    <div className="image">
      {earlyAreaProductImage && (
        <img
          data-early-area-product-image
          alt=""
          aria-hidden="true"
          loading="eager"
          {...earlyImageFetchPriority}
          decoding="async"
          width={195}
          height={395}
          suppressHydrationWarning
        />
      )}
      <Skeleton height="100%" containerClassName="cardSkeletonImage" />
    </div>
    <Skeleton width={70} height={12} />
    <h2>
      <Skeleton width="80%" />
    </h2>
    <div className="prices">
      <Skeleton width={60} height={18} />
    </div>
  </div>
);

export default CardSkeleton;
