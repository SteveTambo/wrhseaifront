import React from "react";
import "./Card.scss";
import { formatUsdc } from "../../lib/money";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import { Link } from "react-router-dom";

// The card renders at 200x400 CSS px (Card.scss) — 2x that for a crisp
// result on high-DPI screens without shipping the full uploaded photo.
const CARD_IMAGE_WIDTH = 400;

// Mirrors the EventStage enum in wrhseapi's schema.prisma. Only set on
// products from stores in the Events area, so everything else falls
// through to the existing "New Season" badge.
const EVENT_STAGE_LABELS = {
  upcoming: "Upcoming",
  early_bird: "Early bird",
  advance: "Advance",
  sold_out: "Sold out",
};

const Card = ({ item, storeName, shareToken }) => {
  const mainImage = item?.img || "";
  const secondaryImage = item?.img2 || mainImage;
  const stageLabel = EVENT_STAGE_LABELS[item?.eventStage];

  return (
    <Link className="link" to={`/product/${item.id}${shareToken ? `?store=${shareToken}` : ""}`}>
      <div className="card">
        {/* A ticket's image is an event poster — its lettering runs to the
            edges, so it's letterboxed rather than cropped to fill. */}
        <div className={`image${stageLabel ? " image--poster" : ""}`}>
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
          <img
            src={cloudinaryUrl(mainImage, CARD_IMAGE_WIDTH)}
            alt=""
            className="mainImg"
            loading="lazy"
            width={200}
            height={400}
          />
          <img
            src={cloudinaryUrl(secondaryImage, CARD_IMAGE_WIDTH)}
            alt=""
            className="secondImg"
            loading="lazy"
            width={200}
            height={400}
          />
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
