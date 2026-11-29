import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import FavoriteRoundedIcon from "@mui/icons-material/FavoriteRounded";
import FavoriteBorderRoundedIcon from "@mui/icons-material/FavoriteBorderRounded";
import {
  assignWishlistProductGroup,
  createWishlistProductGroup,
  fetchWishlist,
  fetchWishlistProductGroups,
  WISHLIST_GROUPS_QUERY_KEY,
  WISHLIST_QUERY_KEY,
  type WishlistItem,
  type WishlistProductGroup,
  type WishlistProductItem,
  type WishlistStoreItem,
} from "../../api/wishlistApi";
import useDocumentMeta from "../../hooks/useDocumentMeta";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import {
  formatPrice,
  WishlistProductCard,
  WishlistStoreCard,
} from "./WishlistCards";
import WishlistTabs, { type WishlistTab } from "./WishlistTabs";
import "./Wishlist.scss";

type LoadState = "loading" | "ready" | "error";

function WishlistHero({
  itemCount,
  total,
  storeCount,
}: {
  itemCount: number;
  total: number;
  storeCount: number;
}) {
  const { t } = useTranslation();
  return (
    <header className="wishlistHero">
      <div className="wishlistHeroInner">
        <div className="wishlistHeroCopy">
          <span className="wishlistEyebrow">
            <span aria-hidden="true" />
            {t("pagesText.wishlist.eyebrow")}
          </span>
          <h1>
            {t("pagesText.wishlist.title")}
            <span>{t("pagesText.wishlist.titleAccent")}</span>
          </h1>
          <p>{t("pagesText.wishlist.intro")}</p>
        </div>
        <div className="wishlistHeroArt" aria-hidden="true">
          <span className="wishlistHeroOrb wishlistHeroOrb--back" />
          <span className="wishlistHeroOrb wishlistHeroOrb--front">
            <FavoriteRoundedIcon />
          </span>
          <span className="wishlistHeroSpark wishlistHeroSpark--one" />
          <span className="wishlistHeroSpark wishlistHeroSpark--two" />
          <span className="wishlistHeroNote">
            {t("pagesText.wishlist.savedForLater")}
          </span>
        </div>
      </div>
      <div className="wishlistStats">
        <div>
          <span>{t("pagesText.wishlist.allSaved")}</span>
          <strong>
            {t("pagesText.wishlist.itemsSaved", { count: itemCount })}
          </strong>
        </div>
        <div>
          <span>{t("pagesText.wishlist.shortlistValue")}</span>
          <strong>{formatPrice(total)} USDC</strong>
        </div>
        <div>
          <span>{t("pagesText.wishlist.storesToExplore")}</span>
          <strong>{storeCount}</strong>
        </div>
      </div>
    </header>
  );
}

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

function WishlistCollection({
  items,
  tab,
  loadState,
  groups,
  groupName,
  groupError,
  creatingGroup,
  movingProduct,
  onSelectTab,
  onGroupNameChange,
  onCreateGroup,
  onMoveProduct,
  onRetry,
}: {
  items: WishlistItem[];
  tab: WishlistTab;
  loadState: LoadState;
  groups: WishlistProductGroup[];
  groupName: string;
  groupError: "groupCreateError" | "groupMoveError" | null;
  creatingGroup: boolean;
  movingProduct: boolean;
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
  const generalGroupId = groups.find((group) => group.name === "General")?.id;
  const groupedProducts = groups.map((group) => ({
    group,
    items: productItems.filter(
      (item) => (item.groupId ?? generalGroupId) === group.id,
    ),
  }));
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
          <>
            <form
              className="wishlistGroupToolbar"
              onSubmit={(event) => {
                event.preventDefault();
                onCreateGroup();
              }}
            >
              <div className="wishlistGroupNameField">
                <label htmlFor="wishlist-group-name">
                  {t("pagesText.wishlist.groupNameLabel")}
                </label>
                <input
                  id="wishlist-group-name"
                  value={groupName}
                  onChange={(event) => onGroupNameChange(event.target.value)}
                  maxLength={40}
                  placeholder={t("pagesText.wishlist.groupNamePlaceholder")}
                />
              </div>
              <button
                type="submit"
                disabled={creatingGroup || !groupName.trim()}
              >
                {creatingGroup
                  ? t("pagesText.wishlist.addingGroup")
                  : t("pagesText.wishlist.addGroup")}
              </button>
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
                  <div className="wishlistGrid">
                    {groupItems.map((item) => (
                      <WishlistProductCard
                        key={item.id}
                        item={item}
                        groups={groups}
                        onGroupChange={(groupId) =>
                          onMoveProduct(item.id, groupId)
                        }
                        updatingGroup={movingProduct}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="wishlistGroupEmpty">
                    {t("pagesText.wishlist.groupEmpty")}
                  </p>
                )}
              </section>
            ))}
          </>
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

function Wishlist() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<WishlistTab>("products");
  const [groupName, setGroupName] = useState("");
  const queryClient = useQueryClient();
  const wishlistQuery = useQuery({
    queryKey: WISHLIST_QUERY_KEY,
    queryFn: fetchWishlist,
    retry: false,
  });
  const groupsQuery = useQuery({
    queryKey: WISHLIST_GROUPS_QUERY_KEY,
    queryFn: fetchWishlistProductGroups,
    retry: false,
  });
  const createGroupMutation = useMutation({
    mutationFn: createWishlistProductGroup,
    onSuccess: async () => {
      setGroupName("");
      await queryClient.invalidateQueries({
        queryKey: WISHLIST_GROUPS_QUERY_KEY,
      });
    },
  });
  const moveProductMutation = useMutation({
    mutationFn: ({
      productId,
      groupId,
    }: {
      productId: string;
      groupId: string;
    }) => assignWishlistProductGroup(productId, groupId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: WISHLIST_QUERY_KEY });
    },
  });
  const items = wishlistQuery.data ?? [];
  const groups = groupsQuery.data ?? [];
  const loadState: LoadState =
    wishlistQuery.isPending || groupsQuery.isPending
      ? "loading"
      : wishlistQuery.isError || groupsQuery.isError
        ? "error"
        : "ready";

  useDocumentMeta({
    title: t("pagesText.wishlist.title"),
    description: t("pagesText.wishlist.intro"),
    path: "/account/wishlist",
    noindex: true,
  });

  const products = items.filter(
    (item): item is WishlistProductItem => item.type === "product",
  );
  const stores = items.filter(
    (item): item is WishlistStoreItem => item.type === "store",
  );
  const total = products.reduce((sum, item) => sum + item.price, 0);

  return (
    <div className="wishlistPage">
      <div className="wishlistDesktopContent">
        <WishlistHero
          itemCount={items.length}
          total={total}
          storeCount={stores.length}
        />
        <WishlistCollection
          items={items}
          tab={activeTab}
          loadState={loadState}
          groups={groups}
          groupName={groupName}
          groupError={
            createGroupMutation.isError
              ? "groupCreateError"
              : moveProductMutation.isError
                ? "groupMoveError"
                : null
          }
          creatingGroup={createGroupMutation.isPending}
          movingProduct={moveProductMutation.isPending}
          onSelectTab={setActiveTab}
          onGroupNameChange={setGroupName}
          onCreateGroup={() => createGroupMutation.mutate(groupName.trim())}
          onMoveProduct={(productId, groupId) =>
            moveProductMutation.mutate({ productId, groupId })
          }
          onRetry={() =>
            void Promise.all([wishlistQuery.refetch(), groupsQuery.refetch()])
          }
        />
      </div>
    </div>
  );
}

export default Wishlist;
