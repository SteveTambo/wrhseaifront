import { Alert, Button } from "@mui/material";
import CinemaScreening from "../CinemaScreening/CinemaScreening";
import { isFoodCart, type CartItem } from "../../redux/cartReducer";
import type { CinemaDetails } from "../../lib/cinema";
import { useTranslation } from "../../i18n";

export function StaleBuildAlert({
  staleBuild,
  isSuccess,
}: {
  staleBuild: boolean;
  isSuccess: boolean;
}) {
  const { t } = useTranslation();
  if (!staleBuild || isSuccess) return null;
  return (
    <Alert
      severity="warning"
      className="staleBuildAlert"
      action={
        <Button
          color="inherit"
          size="small"
          onClick={() => window.location.reload()}
        >
          {t("cart.reload")}
        </Button>
      }
    >
      {t("cart.updateBanner")}
    </Alert>
  );
}

function FoodOrderSummary({ products }: { products: CartItem[] }) {
  const { t } = useTranslation();
  return (
    <div
      className="foodCheckoutSummary"
      aria-label={t("cart.foodOrderSummary")}
    >
      <strong>{t("cart.foodOrder")}</strong>
      {products.map((product) => (
        <p key={product.id}>
          {product.quantity > 1 ? `${product.quantity} × ` : ""}
          {product.title}
        </p>
      ))}
    </div>
  );
}

export function CheckoutSummary({
  products,
  cinemaAttendance,
}: {
  products: CartItem[];
  cinemaAttendance: boolean;
}) {
  if (cinemaAttendance) {
    return (
      <div className="cinemaCheckoutSummary">
        <CinemaScreening
          cinema={products[0].cinema as CinemaDetails | null | undefined}
        />
      </div>
    );
  }
  return isFoodCart(products) ? <FoodOrderSummary products={products} /> : null;
}
