import Skeleton from "react-loading-skeleton";

export function EmbedProductSkeleton({ label }: { label: string }) {
  return (
    <section
      className="wrhseEmbed wrhseEmbedSkeleton wrhseEmbedProductDetail"
      role="status"
      aria-label={label}
    >
      <div className="wrhseEmbedSkeletonMedia" aria-hidden="true">
        <Skeleton height="100%" />
      </div>
      <div className="wrhseEmbedSkeletonDetails" aria-hidden="true">
        <Skeleton width="42%" height={14} />
        <Skeleton width="76%" height={30} />
        <Skeleton width="34%" height={22} />
        <Skeleton count={2} />
        <Skeleton width={180} height={44} />
        <Skeleton width="62%" height={12} />
      </div>
    </section>
  );
}

export function EmbedStoreSkeleton({
  label,
  showHeader = true,
}: {
  label: string;
  showHeader?: boolean;
}) {
  return (
    <div className="wrhseEmbedSkeleton" role="status" aria-label={label}>
      {showHeader && (
        <header className="wrhseEmbedStoreHeader" aria-hidden="true">
          <Skeleton
            circle
            width={56}
            height={56}
            className="wrhseEmbedSkeletonAvatar"
          />
          <div>
            <Skeleton width="65%" height={25} />
            <Skeleton width="85%" height={14} />
          </div>
          <Skeleton width={82} height={16} />
        </header>
      )}
      <div className="wrhseEmbedProducts" aria-hidden="true">
        {[0, 1, 2].map((item) => (
          <article className="wrhseEmbedProduct" key={item}>
            <div className="wrhseEmbedSkeletonMedia">
              <Skeleton height="100%" />
            </div>
            <Skeleton width="78%" height={18} />
            <Skeleton width="42%" height={16} />
            <Skeleton width={96} height={16} />
          </article>
        ))}
      </div>
    </div>
  );
}
