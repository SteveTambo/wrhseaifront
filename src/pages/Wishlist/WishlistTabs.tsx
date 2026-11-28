import { useTranslation } from "../../i18n";
import "../../i18n/lazy";

export type WishlistTab = "products" | "stores";

export default function WishlistTabs({
  activeTab,
  productCount,
  storeCount,
  onSelect,
}: {
  activeTab: WishlistTab;
  productCount: number;
  storeCount: number;
  onSelect: (tab: WishlistTab) => void;
}) {
  const { t } = useTranslation();
  const tabs: { id: WishlistTab; count: number; label: string }[] = [
    {
      id: "products",
      count: productCount,
      label: t("pagesText.wishlist.productsTab"),
    },
    {
      id: "stores",
      count: storeCount,
      label: t("pagesText.wishlist.storesTab"),
    },
  ];

  return (
    <div
      className="wishlistTabs"
      role="tablist"
      tabIndex={0}
      aria-label={t("pagesText.wishlist.savedCollections")}
      onKeyDown={(event) => {
        if (
          event.key === "ArrowRight" ||
          event.key === "ArrowLeft" ||
          event.key === "Home" ||
          event.key === "End"
        ) {
          event.preventDefault();
          const nextTab =
            event.key === "Home"
              ? "products"
              : event.key === "End"
                ? "stores"
                : activeTab === "products"
                  ? "stores"
                  : "products";
          onSelect(nextTab);
          document.getElementById(`wishlist-tab-${nextTab}`)?.focus();
        }
      }}
    >
      {tabs.map((tab) => (
        <button
          type="button"
          role="tab"
          id={`wishlist-tab-${tab.id}`}
          aria-controls={`wishlist-panel-${tab.id}`}
          aria-selected={activeTab === tab.id}
          tabIndex={activeTab === tab.id ? 0 : -1}
          key={tab.id}
          onClick={() => onSelect(tab.id)}
        >
          {tab.label}
          <span>{tab.count}</span>
        </button>
      ))}
    </div>
  );
}
