import type { ReactNode } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import type { ProductTab } from "./productListTypes";
// Icons for the three view tabs.
const TAB_ICONS: Record<string, ReactNode> = {
  drafts: (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3 1.75h5l3 3v7.5H3z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M8 1.75v3h3M5 7h4M5 9.5h4"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  ),
  owned: (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="1.5"
        y="1.5"
        width="5"
        height="5"
        rx="1.2"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <rect
        x="7.5"
        y="1.5"
        width="5"
        height="5"
        rx="1.2"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <rect
        x="1.5"
        y="7.5"
        width="5"
        height="5"
        rx="1.2"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <rect
        x="7.5"
        y="7.5"
        width="5"
        height="5"
        rx="1.2"
        stroke="currentColor"
        strokeWidth="1.4"
      />
    </svg>
  ),
  shared: (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M7 1.5v7M7 8.5 4 5.5M7 8.5l3-3"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M2 9.5v1.8c0 .66.54 1.2 1.2 1.2h7.6c.66 0 1.2-.54 1.2-1.2V9.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  ),
  sharedByMe: (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M7 8.5v-7M7 1.5 4 4.5M7 1.5l3 3"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M2 9.5v1.8c0 .66.54 1.2 1.2 1.2h7.6c.66 0 1.2-.54 1.2-1.2V9.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  ),
};

TAB_ICONS.archived = (
  <svg
    width="14"
    height="14"
    viewBox="0 0 14 14"
    fill="none"
    aria-hidden="true"
  >
    <rect
      x="1.5"
      y="2"
      width="11"
      height="3"
      rx="0.8"
      stroke="currentColor"
      strokeWidth="1.4"
    />
    <path
      d="M2.5 5v6a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1V5M5.5 8h3"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
  </svg>
);

const TABS = [
  { key: "owned", label: "Products" },
  { key: "drafts", label: "Drafts" },
  { key: "shared", label: "Shared with me" },
  { key: "sharedByMe", label: "Products I shared" },
  { key: "archived", label: "Archived" },
] as const satisfies ReadonlyArray<{ key: ProductTab; label: string }>;

type ProductsListTabsProps = {
  tab: ProductTab;
  setTab: (tab: ProductTab) => void;
  tabRefs: { current: Record<string, HTMLButtonElement | null> };
};

export default function ProductsListTabs({
  tab,
  setTab,
  tabRefs,
}: ProductsListTabsProps) {
  const { t } = useTranslation();
  return (
    <div
      className="ticketFilters storeSetupSegmented"
      aria-label={t("merchant.productsListTabs.productView")}
    >
      {TABS.map(({ key, label }) => (
        <button
          key={key}
          type="button"
          ref={(el) => {
            tabRefs.current[key] = el;
          }}
          className={tab === key ? "isActive" : ""}
          aria-pressed={tab === key}
          onClick={() => setTab(key)}
        >
          <span className="storeSetupSegmentedIcon">{TAB_ICONS[key]}</span>
          {label}
        </button>
      ))}
    </div>
  );
}
