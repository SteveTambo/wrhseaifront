import React from "react";
import "./Card.scss";
import { formatUsdc } from "../../lib/money";
import { Link } from "react-router-dom";

// Mirrors the EventStage enum in wrhseapi's schema.prisma. Only set on
// products from stores in the Events area, so everything else falls
// through to the existing "New Season" badge.
const EVENT_STAGE_LABELS = {
  upcoming: "Upcoming",
  early_bird: "Early bird",
  advance: "Advance",
  sold_out: "Sold out",
};

const Card = ({ item, storeName }) => {
  const mainImage = item?.img || "";
  const secondaryImage = item?.img2 || mainImage;
  const stageLabel = EVENT_STAGE_LABELS[item?.eventStage];

  return (
    <Link className="link" to={`/product/${item.id}`}>
      <div className="card">
        <div className="image">
          {/* The stage wins over "New Season" when both apply: for a
              ticket, where the sale has got to is the more useful of the
              two, and stacking two badges in one corner reads as clutter. */}
          {stageLabel ? (
            <span className={`stageBadge stageBadge--${item.eventStage}`}>
              {stageLabel}
            </span>
          ) : (
            item.isNew && <span>New Season</span>
          )}
          <img src={mainImage} alt="" className="mainImg" />
          <img src={secondaryImage} alt="" className="secondImg" />
        </div>
        {storeName && <span className="storeLabel">{storeName}</span>}
        <h2>{item.title}</h2>
        <div className="prices">
          <h3>$USDC{formatUsdc(item.oldPrice ?? Number(item.price) + 4)}</h3>
          <h3>$USDC{formatUsdc(item.price)}</h3>
        </div>
      </div>
    </Link>
  );
};

export default Card;
