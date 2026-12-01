import { useRef, type ChangeEvent, type ReactNode } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { Pagination } from "@mui/material";

type ListPagerProps = {
  page: number;
  pageSize: number;
  totalCount: number;
  noun: string;
  onChange: (page: number) => void;
  summaryIcon?: ReactNode;
  className?: string;
  ariaLabel?: string;
  scrollOnChange?: boolean;
  disabled?: boolean;
};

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
  ariaLabel,
  scrollOnChange = true,
  // While a page is loading, so a second click can't skip past it.
  disabled = false,
}: ListPagerProps) {
  const { t } = useTranslation();
  const rootRef = useRef<HTMLDivElement>(null);

  if (totalCount === 0) return null;

  const pageCount = Math.max(1, Math.ceil(totalCount / pageSize));
  const label =
    noun === "team member"
      ? t("pager.teamMember", { count: totalCount })
      : noun === "order"
        ? t("pager.order", { count: totalCount })
        : noun === "ticket"
          ? t("pager.ticket", { count: totalCount })
          : `${totalCount} ${totalCount === 1 ? noun : `${noun}s`}`;
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, totalCount);

  const goTo = (_event: ChangeEvent<unknown>, value: number) => {
    onChange(value);
    if (scrollOnChange) {
      // The list is the element just before this footer.
      rootRef.current?.previousElementSibling?.scrollIntoView?.({
        block: "start",
        behavior: "smooth",
      });
    }
  };

  return (
    <div className={`storeSetupPagination ${className}`.trim()} ref={rootRef}>
      <p className="storeSetupListSummary">
        {summaryIcon}
        {pageCount > 1 ? t("pager.showing", { first, last, label }) : label}
      </p>
      {pageCount > 1 && (
        <Pagination
          count={pageCount}
          page={page}
          onChange={goTo}
          size="small"
          aria-label={ariaLabel}
          disabled={disabled}
        />
      )}
    </div>
  );
}
