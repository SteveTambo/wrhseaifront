import React from "react";
import "./Card.scss";
import { Link } from "react-router-dom";

const Card = ({ item, storeName }) => {
  const mainImage = item?.img || "";
  const secondaryImage = item?.img2 || mainImage;

  return (
    <Link className="link" to={`/product/${item.id}`}>
      <div className="card">
        <div className="image">
          {item.isNew && <span>New Season</span>}
          <img src={mainImage} alt="" className="mainImg" />
          <img src={secondaryImage} alt="" className="secondImg" />
        </div>
        {storeName && <span className="storeLabel">{storeName}</span>}
        <h2>{item.title}</h2>
        <div className="prices">
          <h3>$USDC{item.oldPrice || Number(item.price) + 4}</h3>
          <h3>$USDC{item.price}</h3>
        </div>
      </div>
    </Link>
  );
};

export default Card;
