import { SharedProductsByMe } from "./SharedProductsByMe";
import type { ProductItem, ProductTab } from "./productListTypes";

export function ProductListSearch({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="storeSetupListToolbar">
      <input
        type="search"
        className="storeSetupSearch storeSetupSearch--soft"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Search by product title"
        aria-label="Search products"
      />
    </div>
  );
}

export function renderProductsSharedByMe(
  items: ProductItem[],
  tab: ProductTab,
  search: string,
  settledSearch: string,
  unsharingKeys: string[],
  handleUnshare: (
    product: ProductItem,
    recipient: { id?: string | number; username?: string },
  ) => void | Promise<void>,
) {
  return (
    <SharedProductsByMe
      items={items}
      tab={tab}
      search={search}
      settledSearch={settledSearch}
      unsharingKeys={unsharingKeys}
      handleUnshare={handleUnshare}
    />
  );
}
