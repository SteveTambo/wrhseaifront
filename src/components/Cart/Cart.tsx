import React from "react";
import { createPortal } from "react-dom";
import "./Cart.scss";
import useCartCheckout from "./useCartCheckout";
import CartContents from "./CartContents";
import { STEP } from "./cartConstants";
/** @param {{ onClose: () => void }} props */
const Cart = ({ onClose }: { onClose: () => void }) => {
  const checkout = useCartCheckout(onClose);
  return createPortal(
    <CartContents {...checkout} onClose={onClose} STEP={STEP} />,
    document.body,
  );
};

export default Cart;
