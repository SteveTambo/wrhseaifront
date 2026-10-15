import useProductDeletion from "./useProductDeletion";
import useProductPinning from "./useProductPinning";
import useProductSharing from "./useProductSharing";
import useProductUnsharing from "./useProductUnsharing";
import type { ProductListActionOptions } from "./productListActionTypes";

export type { Product } from "./productListActionTypes";

/** Archive, pin and share actions for the merchant product lists. */
export default function useProductListActions(
  options: ProductListActionOptions,
) {
  const { handleDelete, isDeleting } = useProductDeletion(options);
  const { handleTogglePin } = useProductPinning(options);
  const { handleShare } = useProductSharing(options);
  const { handleUnshare } = useProductUnsharing(options);
  return {
    handleDelete,
    handleTogglePin,
    handleShare,
    handleUnshare,
    isDeleting,
  };
}
