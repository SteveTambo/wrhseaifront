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
  return (
    <div className="cartItems">
      {products.map((item) => (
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
            {item.size && <div className="ticketType">Size: {item.size}</div>}
            {item.eventStage &&
              EVENT_STAGE_LABELS[
                item.eventStage as keyof typeof EVENT_STAGE_LABELS
              ] && (
                <div className="ticketType">
                  Ticket stage:{" "}
                  {
                    EVENT_STAGE_LABELS[
                      item.eventStage as keyof typeof EVENT_STAGE_LABELS
                    ]
                  }
                </div>
              )}
            {item.seatIds ? (
              <div className="ticketType">
                {item.seatIds.length === 1 ? "Seat" : "Seats"}:{" "}
                {seatsLabel(item.seatIds)}
              </div>
            ) : (
              <div className="qtyStepper">
                <button
                  type="button"
                  onClick={() =>
                    dispatch(
                      updateQuantity({
                        id: item.id,
                        size: item.size,
                        quantity: item.quantity - 1,
                      }),
                    )
                  }
                  aria-label={`Decrease quantity of ${item.title}`}
                >
                  <RemoveIcon fontSize="inherit" />
                </button>
                <span>{item.quantity}</span>
                <button
                  type="button"
                  onClick={() =>
                    dispatch(
                      updateQuantity({
                        id: item.id,
                        size: item.size,
                        quantity: item.quantity + 1,
                      }),
                    )
                  }
                  aria-label={`Increase quantity of ${item.title}`}
                >
                  <AddIcon fontSize="inherit" />
                </button>
              </div>
            )}
            <div className="price">
              ${formatUsdc(item.price)} {currency}
            </div>
          </div>
          <button
            type="button"
            className="delete"
            aria-label={`Remove ${item.title}`}
            onClick={() =>
              dispatch(removeItem({ id: item.id, size: item.size }))
            }
          >
            <DeleteOutlinedIcon fontSize="small" />
          </button>
        </div>
      ))}
    </div>
  );
}
