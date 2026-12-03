import { Link } from "react-router-dom";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import CreateNewFolderOutlinedIcon from "@mui/icons-material/CreateNewFolderOutlined";
import FavoriteBorderRoundedIcon from "@mui/icons-material/FavoriteBorderRounded";
import {
  type WishlistItem,
  type WishlistProductGroup,
  type WishlistProductItem,
  type WishlistStoreItem,
} from "../../api/wishlistApi";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { WishlistProductCard, WishlistStoreCard } from "./WishlistCards";
import WishlistTabs, { type WishlistTab } from "./WishlistTabs";

export type WishlistLoadState = "loading" | "ready" | "error";

function WishlistLoading({ hasItems }: { hasItems: boolean }) {
  const { t } = useTranslation();
  return (
    <div
      className="wishlistGrid wishlistGrid--loading"
      role="status"
      aria-busy="true"
    >
      <span>{t("pagesText.wishlist.loading")}</span>
      {!hasItems &&
        Array.from({ length: 3 }, (_, index) => (
          <div className="wishlistSkeleton" key={index} />
        ))}
    </div>
  );
}

function WishlistLoadError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="wishlistMessage" role="alert">
      <h3>{t("pagesText.wishlist.errorTitle")}</h3>
      <p>{t("pagesText.wishlist.errorBody")}</p>
      <button type="button" onClick={onRetry}>
        {t("pagesText.wishlist.retry")}
      </button>
    </div>
  );
}

function WishlistEmpty({ tab }: { tab: WishlistTab }) {
  const { t } = useTranslation();
  const isProducts = tab === "products";
  return (
    <div className="wishlistMessage wishlistMessage--empty">
      <span className="wishlistEmptyIcon" aria-hidden="true">
        <FavoriteBorderRoundedIcon />
      </span>
      <h3>
        {t(
          isProducts
            ? "pagesText.wishlist.productsEmptyTitle"
            : "pagesText.wishlist.storesEmptyTitle",
        )}
      </h3>
      <p>
        {t(
          isProducts
            ? "pagesText.wishlist.productsEmptyBody"
            : "pagesText.wishlist.storesEmptyBody",
        )}
      </p>
      <Link to="/" className="wishlistPrimaryButton">
        {t(
          isProducts
            ? "pagesText.wishlist.productsEmptyAction"
            : "pagesText.wishlist.storesEmptyAction",
        )}
      </Link>
    </div>
  );
}

function WishlistProductGroups({
  products,
  groups,
  groupName,
  groupError,
  creatingGroup,
  movingProduct,
  movingProductId,
  onGroupNameChange,
  onCreateGroup,
  onMoveProduct,
}: {
  products: WishlistProductItem[];
  groups: WishlistProductGroup[];
  groupName: string;
  groupError: "groupCreateError" | "groupMoveError" | null;
  creatingGroup: boolean;
  movingProduct: boolean;
  movingProductId: string | null;
  onGroupNameChange: (name: string) => void;
  onCreateGroup: () => void;
  onMoveProduct: (productId: string, groupId: string) => void;
}) {
  const { t } = useTranslation();
  const generalGroupId = groups.find((group) => group.name === "General")?.id;
  const groupedProducts = groups.map((group) => ({
    group,
    items: products.filter(
      (item) => (item.groupId ?? generalGroupId) === group.id,
    ),
  }));
  const groupedProductsByStore = (groupItems: WishlistProductItem[]) => {
    const stores = new Map<
      string,
      { name: string; items: WishlistProductItem[] }
    >();
    for (const item of groupItems) {
      const name = item.storeName.trim() || t("pagesText.wishlist.otherStore");
      const key = name.toLocaleLowerCase();
      const store = stores.get(key) ?? { name, items: [] };
      store.items.push(item);
      stores.set(key, store);
    }
    return [...stores.values()].sort((a, b) => a.name.localeCompare(b.name));
  };

  return (
    <>
      <form
        className="wishlistGroupToolbar"
        onSubmit={(event) => {
          event.preventDefault();
          onCreateGroup();
        }}
      >
        <div className="wishlistGroupToolbarIntro">
          <span className="wishlistGroupToolbarIcon" aria-hidden="true">
            <CreateNewFolderOutlinedIcon />
          </span>
          <div>
            <strong>{t("pagesText.wishlist.groupOrganizerTitle")}</strong>
            <p>{t("pagesText.wishlist.groupOrganizerBody")}</p>
          </div>
        </div>
        <div className="wishlistGroupCreateFields">
          <label
            className="wishlistGroupNameField"
            htmlFor="wishlist-group-name"
          >
            <span>{t("pagesText.wishlist.groupNameLabel")}</span>
            <input
              id="wishlist-group-name"
              value={groupName}
              onChange={(event) => onGroupNameChange(event.target.value)}
              maxLength={40}
              placeholder={t("pagesText.wishlist.groupNamePlaceholder")}
            />
          </label>
          <button type="submit" disabled={creatingGroup || !groupName.trim()}>
            <AddRoundedIcon aria-hidden="true" />
            {creatingGroup
              ? t("pagesText.wishlist.addingGroup")
              : t("pagesText.wishlist.addGroup")}
          </button>
        </div>
      </form>
      {groupError && (
        <p className="wishlistActionError" role="alert">
          {groupError === "groupCreateError"
            ? t("pagesText.wishlist.groupCreateError")
            : t("pagesText.wishlist.groupMoveError")}
        </p>
      )}
      {groupedProducts.map(({ group, items: groupItems }) => (
        <section
          className="wishlistGroupSection"
          key={group.id}
          aria-labelledby={`wishlist-group-${group.id}`}
        >
          <header className="wishlistGroupHeader">
            <h3 id={`wishlist-group-${group.id}`}>{group.name}</h3>
            <span>
              {t("pagesText.wishlist.groupItemCount", {
                count: groupItems.length,
              })}
            </span>
          </header>
          {groupItems.length > 0 ? (
            groupedProductsByStore(groupItems).map((store, storeIndex) => {
              const storeHeadingId = `wishlist-store-${group.id}-${storeIndex}`;
              return (
                <section
                  className="wishlistStoreGroup"
                  key={store.name.toLocaleLowerCase()}
                  aria-labelledby={storeHeadingId}
                >
                  <header className="wishlistStoreGroupHeader">
                    <h4 id={storeHeadingId}>{store.name}</h4>
                    <span>
                      {t("pagesText.wishlist.groupItemCount", {
                        count: store.items.length,
                      })}
                    </span>
                  </header>
                  <div className="wishlistGrid">
                    {store.items.map((item) => (
                      <WishlistProductCard
                        key={item.id}
                        item={item}
                        groups={groups}
                        onGroupChange={(groupId) =>
                          onMoveProduct(item.id, groupId)
                        }
                        updatingGroup={movingProductId === item.id}
                        groupChangeDisabled={movingProduct}
                      />
                    ))}
                  </div>
                </section>
              );
            })
          ) : (
            <p className="wishlistGroupEmpty">
              {t("pagesText.wishlist.groupEmpty")}
            </p>
          )}
        </section>
      ))}
    </>
  );
}

function WishlistCollection({
  items,
  tab,
  loadState,
  groups,
  groupName,
  groupError,
  creatingGroup,
  movingProduct,
  movingProductId,
  onSelectTab,
  onGroupNameChange,
  onCreateGroup,
  onMoveProduct,
  onRetry,
}: {
  items: WishlistItem[];
  tab: WishlistTab;
  loadState: WishlistLoadState;
  groups: WishlistProductGroup[];
  groupName: string;
  groupError: "groupCreateError" | "groupMoveError" | null;
  creatingGroup: boolean;
  movingProduct: boolean;
  movingProductId: string | null;
  onSelectTab: (tab: WishlistTab) => void;
  onGroupNameChange: (name: string) => void;
  onCreateGroup: () => void;
  onMoveProduct: (productId: string, groupId: string) => void;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  const productItems = items.filter(
    (item): item is WishlistProductItem => item.type === "product",
  );
  const storeItems = items.filter(
    (item): item is WishlistStoreItem => item.type === "store",
  );
  const tabItems = tab === "products" ? productItems : storeItems;
  const title =
    tab === "products"
      ? t("pagesText.wishlist.productsTab")
      : t("pagesText.wishlist.storesTab");
  const storesByArea = new Map<string, WishlistStoreItem[]>();
  for (const item of storeItems) {
    const areaName = item.areaName?.trim() || t("pagesText.wishlist.otherArea");
    const areaItems = storesByArea.get(areaName) ?? [];
    areaItems.push(item);
    storesByArea.set(areaName, areaItems);
  }
  const groupedStores = [...storesByArea.entries()].sort(([a], [b]) =>
    a.localeCompare(b),
  );

  return (
    <section className="wishlistCollection" aria-labelledby="wishlist-heading">
      <div className="wishlistCollectionHead">
        <div>
          <span className="wishlistSectionKicker">
            {t("pagesText.wishlist.eyebrow")}
          </span>
          <h2 id="wishlist-heading">{title}</h2>
        </div>
        <Link className="wishlistBrowseLink" to="/">
          {t("pagesText.wishlist.browse")}
          <ArrowForwardRoundedIcon aria-hidden="true" />
        </Link>
      </div>
      <WishlistTabs
        activeTab={tab}
        productCount={productItems.length}
        storeCount={storeItems.length}
        onSelect={onSelectTab}
      />
      <div
        className="wishlistTabPanel"
        key={tab}
        role="tabpanel"
        id={`wishlist-panel-${tab}`}
        aria-labelledby={`wishlist-tab-${tab}`}
        tabIndex={0}
      >
        {loadState === "loading" && (
          <WishlistLoading hasItems={tabItems.length > 0} />
        )}
        {loadState === "error" && <WishlistLoadError onRetry={onRetry} />}
        {loadState === "ready" && tabItems.length === 0 && (
          <WishlistEmpty tab={tab} />
        )}
        {loadState === "ready" && tab === "products" && (
          <WishlistProductGroups
            products={productItems}
            groups={groups}
            groupName={groupName}
            groupError={groupError}
            creatingGroup={creatingGroup}
            movingProduct={movingProduct}
            movingProductId={movingProductId}
            onGroupNameChange={onGroupNameChange}
            onCreateGroup={onCreateGroup}
            onMoveProduct={onMoveProduct}
          />
        )}
        {loadState === "ready" && tab === "stores" && storeItems.length > 0 && (
          <div className="wishlistAreaGroups">
            {groupedStores.map(([areaName, areaItems]) => (
              <section
                className="wishlistGroupSection"
                key={areaName}
                aria-labelledby={`wishlist-area-${areaItems[0].id}`}
              >
                <header className="wishlistGroupHeader">
                  <h3 id={`wishlist-area-${areaItems[0].id}`}>{areaName}</h3>
                  <span>
                    {t("pagesText.wishlist.groupItemCount", {
                      count: areaItems.length,
                    })}
                  </span>
                </header>
                <div className="wishlistGrid">
                  {areaItems.map((item) => (
                    <WishlistStoreCard key={item.id} item={item} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export default WishlistCollection;
