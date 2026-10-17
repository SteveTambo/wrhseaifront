import { useMemo } from "react";
import type { Dispatch, ReactNode, SetStateAction } from "react";
import { ProductsTable } from "./ProductsListViews";
import { renderProductsSharedByMe } from "./ProductsListExtras";
import { filterProductItems } from "./productListHelpers";
import type { ProductItem, ProductTab, TeamMember } from "./productListTypes";

interface Options {
  products: ProductItem[] | null;
  sharedProducts: ProductItem[];
  productsSharedByMe: ProductItem[];
  search: string;
  debouncedSearch: string;
  tab: ProductTab;
  shareSuccessId: string | number | null;
  pinningId: string | number | null;
  handleTogglePin: (product: ProductItem) => void;
  isDeleting: boolean;
  pendingDelete: ProductItem | null;
  setPendingDelete: (product: ProductItem | null) => void;
  shareTarget: Record<string, string>;
  setShareTarget: Dispatch<SetStateAction<Record<string, string>>>;
  teamMembers: TeamMember[];
  sharingId: string | number | null;
  handleShare: (productId: string | number) => void;
  unsharingKeys: string[];
  handleUnshare: (
    product: ProductItem,
    recipient: { id?: string | number; username?: string },
  ) => void | Promise<void>;
}

export default function useProductListPresentation({
  products,
  sharedProducts,
  productsSharedByMe,
  search,
  debouncedSearch,
  tab,
  shareSuccessId,
  pinningId,
  handleTogglePin,
  isDeleting,
  pendingDelete,
  setPendingDelete,
  shareTarget,
  setShareTarget,
  teamMembers,
  sharingId,
  handleShare,
  unsharingKeys,
  handleUnshare,
}: Options) {
  const renderTable = (
    items: ProductItem[],
    mode: "owned" | "shared" = "owned",
  ): ReactNode => (
    <ProductsTable
      items={items}
      mode={mode}
      search={search}
      settledSearch={debouncedSearch}
      tab={tab}
      shareSuccessId={shareSuccessId}
      pinningId={pinningId}
      handleTogglePin={handleTogglePin}
      isDeleting={isDeleting}
      pendingDelete={pendingDelete}
      setPendingDelete={setPendingDelete}
      shareTarget={shareTarget}
      setShareTarget={setShareTarget}
      teamMembers={teamMembers}
      sharingId={sharingId}
      handleShare={handleShare}
    />
  );
  const filteredOwned = useMemo(
    () => filterProductItems(products || [], search),
    [products, search],
  );
  const filteredShared = useMemo(
    () => filterProductItems(sharedProducts, search),
    [sharedProducts, search],
  );
  const filteredSharedByMe = useMemo(
    () => filterProductItems(productsSharedByMe, search),
    [productsSharedByMe, search],
  );
  const sharedByMeContent = renderProductsSharedByMe(
    filteredSharedByMe,
    tab,
    search,
    debouncedSearch,
    unsharingKeys,
    handleUnshare,
  );

  return { renderTable, filteredOwned, filteredShared, sharedByMeContent };
}
