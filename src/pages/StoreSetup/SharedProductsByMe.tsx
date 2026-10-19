import type { ProductItem, ProductTab } from "./productListTypes";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { ProductsTable } from "./ProductsListViews";
import SharedProductCard, { type SharedRecipient } from "./SharedProductCard";

interface SharedProductsByMeProps {
  items: ProductItem[];
  tab: ProductTab;
  search: string;
  settledSearch?: string;
  unsharingKeys: string[];
  handleUnshare: (
    product: ProductItem,
    recipient: SharedRecipient,
  ) => void | Promise<void>;
}

export function SharedProductsByMe({
  items,
  tab,
  search,
  settledSearch = search,
  unsharingKeys,
  handleUnshare,
}: SharedProductsByMeProps) {
  const { t } = useTranslation();
  if (items.length === 0) {
    return (
      <ProductsTable
        items={items}
        mode="sharedByMe"
        search={search}
        settledSearch={settledSearch}
        tab={tab}
      />
    );
  }

  return (
    <div className="storeSetupSharedProducts" key={`${tab}-${settledSearch}`}>
      <div className="storeSetupSharedProductsIntro">
        <span
          className="storeSetupSharedProductsIntroGraphic"
          aria-hidden="true"
        >
          <svg width="34" height="34" viewBox="0 0 34 34" fill="none">
            <rect
              x="3"
              y="9"
              width="15"
              height="18"
              rx="3"
              stroke="currentColor"
              strokeWidth="1.8"
            />
            <path
              d="M7 14h7M7 18h7M7 22h4"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <circle
              cx="24.5"
              cy="10"
              r="4.5"
              fill="var(--color-paper)"
              stroke="currentColor"
              strokeWidth="1.8"
            />
            <circle
              cx="27"
              cy="24"
              r="4.5"
              fill="var(--color-paper)"
              stroke="currentColor"
              strokeWidth="1.8"
            />
            <path
              d="m18 13 3-1.5M18 23l4.5.5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </span>
        <div>
          <strong>{t("merchant.sharedProductsByMe.sharedAccess")}</strong>
          <span>{t("merchant.sharedProductsByMe.eachProductIsShownOnce")}</span>
        </div>
      </div>
      <div className="storeSetupSharedProductGrid">
        {items.map((product) => {
          const sharedWith = product.sharedWith;
          const recipients: SharedRecipient[] = Array.isArray(sharedWith)
            ? sharedWith
            : typeof sharedWith === "string" && sharedWith
              ? [{ username: sharedWith }]
              : [];
          return (
            <SharedProductCard
              key={product.id}
              product={product}
              recipients={recipients}
              unsharingKeys={unsharingKeys}
              handleUnshare={handleUnshare}
            />
          );
        })}
      </div>
    </div>
  );
}
