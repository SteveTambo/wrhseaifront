import {
  isConsignmentOrder,
  netAmount,
  totalAmount,
  totalSupplierAmount,
  transactionFee,
  vatAmount,
} from "../../lib/orderTotals";
import { formatUsdc } from "../../lib/money";

/** @param {{ products: import("../../redux/cartReducer").CartItem[], currency: string }} props */
export default function CartTotals({ products, currency }) {
  const totalProducts =
    /** @type {import("../../lib/orderTotals").CartProduct[]} */ (products);
  return (
    <div className="totals">
      <div className="total">
        <span>Subtotal</span>
        <span>
          ${formatUsdc(netAmount(totalProducts))} {currency}
        </span>
      </div>
      <div className="total">
        <span>VAT (16%)</span>
        <span>
          ${formatUsdc(vatAmount(totalProducts))} {currency}
        </span>
      </div>
      <div className="total">
        <span>Transaction fee (1.6%)</span>
        <span>
          ${formatUsdc(transactionFee(totalProducts))} {currency}
        </span>
      </div>
      {isConsignmentOrder(totalProducts) && (
        <div className="total">
          <span>Supplier settlement (est.)</span>
          <span>
            ${formatUsdc(totalSupplierAmount(totalProducts))} {currency}
          </span>
        </div>
      )}
      <div className="total grandTotal">
        <span>Total</span>
        <span>
          ${formatUsdc(totalAmount(totalProducts))} {currency}
        </span>
      </div>
    </div>
  );
}
