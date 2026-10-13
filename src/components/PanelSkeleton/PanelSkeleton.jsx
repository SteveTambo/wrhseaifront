import Skeleton from "react-loading-skeleton";

/**
 * Stands in for a table or panel while it loads, so the page keeps roughly
 * the height it will have instead of jumping when the rows arrive.
 * @param {{ rows?: number }} props
 */
const PanelSkeleton = ({ rows = 5 }) => (
  <div
    role="status"
    aria-live="polite"
    aria-label="Loading"
    style={{ display: "grid", gap: 8, width: "100%", minHeight: rows * 52 }}
  >
    {Array.from({ length: rows }).map((_, index) => (
      <Skeleton key={index} height={44} />
    ))}
  </div>
);

export default PanelSkeleton;
