// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React, { useRef } from "react";
import { Pagination } from "@mui/material";

// Footer for paged lists (Orders, Tickets): the count and range, plus
// page controls when there's more than one page. The count always shows
// so a short list reads as complete.
export default function ListPager({
  page,
  pageSize,
  totalCount,
  noun,
  onChange,
  summaryIcon = null,
  className = "",
  // While a page is loading, so a second click can't skip past it.
  disabled = false,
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
          disabled={disabled}
        />
      )}
    </div>
  );
}
