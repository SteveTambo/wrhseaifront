import React from "react";
import "./Card.scss";

// Empty rows should feel like part of the marketplace, not pretend to be
// products. The monochrome cards deliberately keep that state quiet.
const PLACEHOLDERS = ["COMING SOON", "NEW DROP", "IN THE WORKS", "STAY TUNED"];

const CardPlaceholder = ({ index = 0, category = "" }) => {
  const label = PLACEHOLDERS[index % PLACEHOLDERS.length];
  const collection = category.toLowerCase().includes("event") ? "EVENTS" : "MARKETPLACE";

  return (
    <div className="card cardPlaceholder" aria-label={`${label} placeholder`}>
      <div className="cardPlaceholderImage">
        <span className="cardPlaceholderMark">WRHSE</span>
        <div className="cardPlaceholderCenter">
          <span>{label}</span>
          <small>{collection}</small>
        </div>
        <span className="cardPlaceholderNumber">0{index + 1}</span>
      </div>
      <span className="storeLabel">WRHSE</span>
      <h2>More to discover soon</h2>
      <div className="cardPlaceholderMeta">
        <span>Curated marketplace</span>
        <span>SOON</span>
      </div>
    </div>
  );
};

export default CardPlaceholder;
