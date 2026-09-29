// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React, { useRef } from "react";
import { Pagination } from "@mui/material";

// The footer under Store Setup's paged lists (Orders, Tickets): how many
// there are and which slice is showing, plus page controls once there's
// more than one page. The count shows even on a single page, so a short
// list still says it's complete instead of leaving a merchant to wonder
// whether there's more below.
export default function ListPager({
  page,
  pageSize,
  totalCount,
  noun,
  onChange,
  summaryIcon = null,
  className = "",
}) {
  const rootRef = useRef(null);

  if (totalCount === 0) return null;

  const pageCount = Math.max(1, Math.ceil(totalCount / pageSize));
  const label = `${totalCount} ${totalCount === 1 ? noun : `${noun}s`}`;
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, totalCount);

  const goTo = (_, value) => {
    onChange(value);
    // The controls sit at the bottom of the list, so without this a phone
    // lands on the new page already scrolled to its end. The list is the
    // element just before this footer.
    rootRef.current?.previousElementSibling?.scrollIntoView?.({
      block: "start",
      behavior: "smooth",
    });
  };

  return (
    <div className={`storeSetupPagination ${className}`.trim()} ref={rootRef}>
      <p className="storeSetupListSummary">
        {summaryIcon}
        {pageCount > 1 ? `Showing ${first}–${last} of ${label}` : label}
      </p>
      {pageCount > 1 && (
        <Pagination
          count={pageCount}
          page={page}
          onChange={goTo}
          size="small"
        />
      )}
    </div>
  );
}
