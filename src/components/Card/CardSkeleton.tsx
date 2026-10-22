import React from "react";
import Skeleton from "react-loading-skeleton";
import "./Card.scss";

// Loading placeholder that reuses Card's classes so sizes match.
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
