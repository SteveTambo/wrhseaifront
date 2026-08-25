import React from "react";
import Skeleton from "react-loading-skeleton";
import "./Card.scss";

// Placeholder for one Card while its list is loading — reuses Card's own
// classes (.card/.image/.storeLabel/.prices) so it matches real cards'
// size/spacing exactly with zero skeleton-specific CSS of its own.
const CardSkeleton = () => (
  <div className="card">
    <div className="image">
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
