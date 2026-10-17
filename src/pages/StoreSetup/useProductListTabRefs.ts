import { useEffect, useRef } from "react";
import type { ProductTab } from "./productListTypes";

export default function useProductListTabRefs(tab: ProductTab) {
  const tabRefs = useRef<Record<ProductTab, HTMLButtonElement | null>>({
    owned: null,
    drafts: null,
    shared: null,
    sharedByMe: null,
    archived: null,
  });

  useEffect(() => {
    const activeTab = tabRefs.current[tab];
    if (typeof activeTab?.scrollIntoView === "function") {
      activeTab.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, [tab]);

  return tabRefs;
}
