// @ts-nocheck
import CinemaScreening from "../CinemaScreening/CinemaScreening";

import React from "react";
import "./Card.scss";
import { formatUsdc } from "../../lib/money";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import { EVENT_STAGE_LABELS } from "../../lib/eventStage";
import { Link } from "react-router-dom";
import PushPinOutlinedIcon from "@mui/icons-material/PushPinOutlined";

// At least 2x the 198px display width for high-DPI screens.
const CARD_IMAGE_WIDTH = 400;

const Card = ({ item, storeName, shareToken }) => {
  const mainImage = item?.img || "";
  // Only a distinct second photo is worth a hover swap.
  const secondaryImage =
    item?.img2 && item.img2 !== mainImage ? item.img2 : null;
  const stageLabel = EVENT_STAGE_LABELS[item?.eventStage];

  return (
    <Link
      className="link"
      to={`/product/${item.id}${shareToken ? `?store=${shareToken}` : ""}`}
    >
      <div className="card">
        {/* Event posters are letterboxed, not cropped, to keep their text. */}
        <div className={`image${stageLabel ? " image--poster" : ""}`}>
          {/* The stage wins over "New Season" when both apply: for a
              ticket, where the sale has got to is the more useful of the
              two, and stacking two badges in one corner reads as clutter. */}
          {stageLabel ? (
            <span className={`stageBadge stageBadge--${item.eventStage}`}>
              {stageLabel}
            </span>
          ) : item.admissionKind === "CINEMA" ? (
            <span className="stageBadge stageBadge--cinema">Screening</span>
          ) : (
            item.isNew && <span>New Season</span>
          )}
          {item.isPinned === true && (
            <span
              className="pinBadge"
              title="Pinned to storefront"
              aria-label="Pinned to storefront"
            >
              <PushPinOutlinedIcon fontSize="inherit" />
            </span>
          )}
          <img
            src={cloudinaryUrl(mainImage, CARD_IMAGE_WIDTH)}
            alt=""
            className="mainImg"
            loading="lazy"
            width={198}
            height={398}
          />
          {secondaryImage && (
            <img
              src={cloudinaryUrl(secondaryImage, CARD_IMAGE_WIDTH)}
              alt=""
              className="secondImg"
              loading="lazy"
              width={198}
              height={398}
            />
          )}
        </div>
        {storeName && <span className="storeLabel">{storeName}</span>}
        <h2>{item.title}</h2>
        <CinemaScreening cinema={item.cinemaScreening} compact />
        <div className="prices">
          <h3>$USDC{formatUsdc(item.price)}</h3>
        </div>
      </div>
    </Link>
  );
};

export default Card;
