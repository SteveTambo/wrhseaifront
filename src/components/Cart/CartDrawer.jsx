import CloseIcon from "@mui/icons-material/Close";
import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import CartItemList from "./CartItemList";
import CartTotals from "./CartTotals";

/** @param {{ products: import("../../redux/cartReducer").CartItem[], catalogCurrency: string, drawerRef: { current: HTMLDivElement|null }, isEmpty: boolean, onClose: () => void, dispatch: (action:any)=>void, handleCheckoutClick: () => void, setConfirmingReset: (show:boolean)=>void }} props */
export default function CartDrawer({
  products,
  catalogCurrency,
  drawerRef,
  isEmpty,
  onClose,
  dispatch,
  handleCheckoutClick,
  setConfirmingReset,
}) {
  return (
    <>
      <div className="cartOverlay" onClick={onClose} aria-hidden="true" />
      <div
        className="cart"
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-title"
        tabIndex={-1}
      >
        <div className="cartHeader">
          <h2 id="cart-title">
            Your cart{!isEmpty && ` (${products.length})`}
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
