import CloseIcon from "@mui/icons-material/Close";
import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import CartItemList from "./CartItemList";
import CartTotals from "./CartTotals";
import type { CartItem } from "../../redux/cartReducer";
import type { AppDispatch } from "../../redux/store";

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
            Your cart
            {!isEmpty && (
              <span
                className="cartHeaderCount"
                role="img"
                aria-label={`${products.length} ${products.length === 1 ? "item" : "items"} in cart`}
              >
                {products.length}
              </span>
            )}
          </h2>
          <button
            type="button"
            className="cartClose"
            onClick={onClose}
            aria-label="Close cart"
          >
            <CloseIcon fontSize="small" />
          </button>
        </div>
        {isEmpty ? (
          <div className="cartEmpty">
            <ShoppingCartOutlinedIcon />
            <p>Your cart is empty</p>
            <span>Add something you like and it'll show up here.</span>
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
              Proceed to checkout
            </button>
            <button className="reset" onClick={() => setConfirmingReset(true)}>
              Reset cart
            </button>
          </>
        )}
      </div>
    </>
  );
}
