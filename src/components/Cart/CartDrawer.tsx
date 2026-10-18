import CloseIcon from "@mui/icons-material/Close";
import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import CartItemList from "./CartItemList";
import CartTotals from "./CartTotals";
import type { CartItem } from "../../redux/cartReducer";
import type { AppDispatch } from "../../redux/store";
import { useTranslation } from "../../i18n";

interface CartDrawerProps {
  products: CartItem[];
  catalogCurrency: string;
  drawerRef: React.RefObject<HTMLDivElement | null>;
  isEmpty: boolean;
  onClose: () => void;
  dispatch: AppDispatch;
  handleCheckoutClick: () => void;
  setConfirmingReset: (show: boolean) => void;
}

export default function CartDrawer({
  products,
  catalogCurrency,
  drawerRef,
  isEmpty,
  onClose,
  dispatch,
  handleCheckoutClick,
  setConfirmingReset,
}: CartDrawerProps) {
  const { t } = useTranslation();
  return (
    <>
      <div className="cartOverlay" onClick={onClose} aria-hidden="true" />
      <div
        className="cart"
        ref={drawerRef as React.Ref<HTMLDivElement>}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-title"
        tabIndex={-1}
      >
        <div className="cartHeader">
          <h2 id="cart-title">
            {t("cart.title")}
            {!isEmpty && (
              <span
                className="cartHeaderCount"
                role="img"
                aria-label={t(
                  products.length === 1
                    ? "cart.itemInCart"
                    : "cart.itemsInCart",
                  { count: products.length },
                )}
              >
                {products.length}
              </span>
            )}
          </h2>
          <button
            type="button"
            className="cartClose"
            onClick={onClose}
            aria-label={t("cart.close")}
          >
            <CloseIcon fontSize="small" />
          </button>
        </div>
        {isEmpty ? (
          <div className="cartEmpty">
            <ShoppingCartOutlinedIcon />
            <p>{t("cart.empty")}</p>
            <span>{t("cart.emptyHint")}</span>
          </div>
        ) : (
          <>
            <CartItemList
              products={products}
              currency={catalogCurrency}
              dispatch={dispatch}
            />
            <CartTotals products={products} currency={catalogCurrency} />
            <button className="checkoutBtn" onClick={handleCheckoutClick}>
              {t("cart.proceed")}
            </button>
            <button className="reset" onClick={() => setConfirmingReset(true)}>
              {t("cart.reset")}
            </button>
          </>
        )}
      </div>
    </>
  );
}
