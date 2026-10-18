import {
  isConsignmentOrder,
  netAmount,
  totalAmount,
  totalSupplierAmount,
  transactionFee,
  vatAmount,
} from "../../lib/orderTotals";
import { formatUsdc } from "../../lib/money";
import type { CartItem } from "../../redux/cartReducer";
import { useTranslation } from "../../i18n";

interface CartTotalsProps {
  products: CartItem[];
  currency: string;
}

export default function CartTotals({ products, currency }: CartTotalsProps) {
  const { t } = useTranslation();
  const totalProducts = products;
  return (
    <div className="totals">
      <div className="total">
        <span>{t("cart.subtotal")}</span>
        <span>
          ${formatUsdc(netAmount(totalProducts))} {currency}
        </span>
      </div>
      <div className="total">
        <span>{t("cart.vat")}</span>
        <span>
          ${formatUsdc(vatAmount(totalProducts))} {currency}
        </span>
      </div>
      <div className="total">
        <span>{t("cart.transactionFee")}</span>
        <span>
          ${formatUsdc(transactionFee(totalProducts))} {currency}
        </span>
      </div>
      {isConsignmentOrder(totalProducts) && (
        <div className="total">
          <span>{t("cart.supplierSettlement")}</span>
          <span>
            ${formatUsdc(totalSupplierAmount(totalProducts))} {currency}
          </span>
        </div>
      )}
      <div className="total grandTotal">
        <span>{t("cart.total")}</span>
        <span>
          ${formatUsdc(totalAmount(totalProducts))} {currency}
        </span>
      </div>
    </div>
  );
}
