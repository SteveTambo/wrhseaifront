import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import FavoriteRoundedIcon from "@mui/icons-material/FavoriteRounded";
import {
  assignWishlistProductGroup,
  createWishlistProductGroup,
  fetchWishlist,
  fetchWishlistProductGroups,
  WISHLIST_GROUPS_QUERY_KEY,
  WISHLIST_QUERY_KEY,
  type WishlistProductItem,
  type WishlistStoreItem,
} from "../../api/wishlistApi";
import useDocumentMeta from "../../hooks/useDocumentMeta";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { formatPrice } from "./WishlistCards";
import WishlistCollection, {
  type WishlistLoadState,
} from "./WishlistCollection";
import type { WishlistTab } from "./WishlistTabs";
import "./Wishlist.scss";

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
  const loadState: WishlistLoadState =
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
          movingProductId={
            moveProductMutation.isPending
              ? moveProductMutation.variables.productId
              : null
          }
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
