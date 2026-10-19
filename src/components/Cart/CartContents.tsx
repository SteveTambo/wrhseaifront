import ConfirmDialog from "../ConfirmDialog/ConfirmDialog";
import { resetCart } from "../../redux/cartReducer";
import type { Dispatch, UnknownAction } from "@reduxjs/toolkit";
import type { RefObject } from "react";
import CartDrawer from "./CartDrawer";
import CartCheckoutDialog from "./CartCheckoutDialog";
import type { CartCheckoutDialogProps } from "./CartCheckoutDialog";
import { useTranslation } from "../../i18n";

type CartContentsProps = CartCheckoutDialogProps & {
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
  const { t } = useTranslation();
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
        title={t("cart.emptyConfirmTitle")}
        message={t("cart.emptyConfirmMessage")}
        confirmLabel={t("cart.emptyConfirmAction")}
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
