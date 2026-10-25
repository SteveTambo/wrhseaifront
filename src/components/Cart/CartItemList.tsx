import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import { updateQuantity, removeItem } from "../../redux/cartReducer";
import { EVENT_STAGE_LABELS } from "../../lib/eventStage";
import { seatsLabel } from "../../lib/cinemaSeats";
import { formatUsdc } from "../../lib/money";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import type { AppDispatch } from "../../redux/store";

import type { CartItem } from "../../redux/cartReducer";
import { useTranslation } from "../../i18n";

interface CartItemListProps {
  products: CartItem[];
  currency: string;
  dispatch: AppDispatch;
}

export default function CartItemList({
  products,
  currency,
  dispatch,
}: CartItemListProps) {
  const { t } = useTranslation();
  const quantityByProduct = new Map<string, number>();
  for (const product of products) {
    const key = String(product.id);
    quantityByProduct.set(
      key,
      (quantityByProduct.get(key) ?? 0) + product.quantity,
    );
  }
  const capFor = (item: CartItem) => {
    const sizeAtCap =
      item.sizeStock !== undefined && item.quantity >= item.sizeStock;
    const productAtCap =
      item.productStock !== undefined &&
      (quantityByProduct.get(String(item.id)) ?? 0) >= item.productStock;
    if (sizeAtCap) return item.sizeStock;
    return productAtCap ? item.productStock : undefined;
  };
  return (
    <div className="cartItems">
      {products.map((item) => {
        const cap = capFor(item);
        return (
          <div className="item" key={`${item.id}:${item.size ?? ""}`}>
            <img
              src={cloudinaryUrl(item.img, 168) || ""}
              alt=""
              width={56}
              height={68}
              loading="lazy"
            />
            <div className="details">
              <h2>{item.title}</h2>
              {item.size && (
                <div className="ticketType">
                  {t("cart.itemSize", { size: item.size })}
                </div>
              )}
              {item.eventStage &&
                EVENT_STAGE_LABELS[
                  item.eventStage as keyof typeof EVENT_STAGE_LABELS
                ] && (
                  <div className="ticketType">
                    {t("cart.ticketStage", {
                      stage: t(
                        `cart.eventStages.${item.eventStage as keyof typeof EVENT_STAGE_LABELS}`,
                      ),
                    })}
                  </div>
                )}
              {item.seatIds ? (
                <div className="ticketType">
                  {t(item.seatIds.length === 1 ? "cart.seat" : "cart.seats", {
                    seats: seatsLabel(item.seatIds),
                  })}
                </div>
              ) : (
                <div className="qtyStepper">
                  <button
                    type="button"
                    disabled={item.quantity <= 1}
                    onClick={() =>
                      dispatch(
                        updateQuantity({
                          id: item.id,
                          size: item.size,
                          quantity: item.quantity - 1,
                        }),
                      )
                    }
                    aria-label={t("cart.decreaseQuantityOf", {
                      title: item.title,
                    })}
                  >
                    <RemoveIcon fontSize="inherit" />
                  </button>
                  <span>{item.quantity}</span>
                  <button
                    type="button"
                    disabled={cap !== undefined}
                    onClick={() =>
                      dispatch(
                        updateQuantity({
                          id: item.id,
                          size: item.size,
                          quantity: item.quantity + 1,
                        }),
                      )
                    }
                    aria-label={t("cart.increaseQuantityOf", {
                      title: item.title,
                    })}
                  >
                    <AddIcon fontSize="inherit" />
                  </button>
                </div>
              )}
              {cap !== undefined && !item.seatIds && (
                <div className="ticketType">
                  {t("product.allInCart", { stock: cap })}
                </div>
              )}
              <div className="price">
                ${formatUsdc(item.price)} {currency}
              </div>
            </div>
            <button
              type="button"
              className="delete"
              aria-label={t("cart.removeItem", { title: item.title })}
              onClick={() =>
                dispatch(removeItem({ id: item.id, size: item.size }))
              }
            >
              <DeleteOutlinedIcon fontSize="small" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
