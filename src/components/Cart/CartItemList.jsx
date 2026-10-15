import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import { updateQuantity, removeItem } from "../../redux/cartReducer";
import { EVENT_STAGE_LABELS } from "../../lib/eventStage";
import { seatsLabel } from "../../lib/cinemaSeats";
import { formatUsdc } from "../../lib/money";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";

/** @typedef {import("../../redux/cartReducer").CartItem} CartItem */
/** @param {{ products: CartItem[], currency: string, dispatch: (action: any) => void }} props */
export default function CartItemList({ products, currency, dispatch }) {
  return (
    <div className="cartItems">
      {products.map((item) => (
        <div className="item" key={item.id}>
          <img
            src={cloudinaryUrl(item.img, 168) || ""}
            alt=""
            width={56}
            height={68}
            loading="lazy"
          />
          <div className="details">
            <h2>{item.title}</h2>
            {item.eventStage &&
              EVENT_STAGE_LABELS[
                /** @type {keyof typeof EVENT_STAGE_LABELS} */ (item.eventStage)
              ] && (
                <div className="ticketType">
                  Ticket stage:{" "}
                  {
                    EVENT_STAGE_LABELS[
                      /** @type {keyof typeof EVENT_STAGE_LABELS} */ (
                        item.eventStage
                      )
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
            onClick={() => dispatch(removeItem(item.id))}
          >
            <DeleteOutlinedIcon fontSize="small" />
          </button>
        </div>
      ))}
    </div>
  );
}
