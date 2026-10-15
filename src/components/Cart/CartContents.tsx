import ConfirmDialog from "../ConfirmDialog/ConfirmDialog";
import { resetCart } from "../../redux/cartReducer";
import type { CartItem } from "../../redux/cartReducer";
import type { Dispatch, UnknownAction } from "@reduxjs/toolkit";
import type { RefObject } from "react";
import CartDrawer from "./CartDrawer";
import CartCheckoutDialog from "./CartCheckoutDialog";

type CartContentsProps = Record<string, unknown> & {
  products: CartItem[];
  catalogCurrency: string;
  drawerRef: RefObject<HTMLDivElement | null>;
  isEmpty: boolean;
  onClose: () => void;
  dispatch: Dispatch<UnknownAction>;
  handleCheckoutClick: () => void;
  setConfirmingReset: (open: boolean) => void;
  confirmingReset: boolean;
};

export default function CartContents(props: CartContentsProps) {
  const {
    products,
    catalogCurrency,
    drawerRef,
    isEmpty,
    onClose,
    dispatch,
    handleCheckoutClick,
    confirmingReset,
    setConfirmingReset,
  } = props;
  return (
    <>
      <CartDrawer
        products={products}
        catalogCurrency={catalogCurrency}
        drawerRef={drawerRef}
        isEmpty={isEmpty}
        onClose={onClose}
        dispatch={dispatch}
        handleCheckoutClick={handleCheckoutClick}
        setConfirmingReset={setConfirmingReset}
      />
      <ConfirmDialog
        open={confirmingReset}
        title="Empty your cart?"
        message="Every item will be removed from your cart."
        confirmLabel="Empty cart"
        onConfirm={() => {
          dispatch(resetCart());
          setConfirmingReset(false);
        }}
        onClose={() => setConfirmingReset(false)}
      />
      <CartCheckoutDialog {...props} />
    </>
  );
}
