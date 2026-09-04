import React from "react";
import "./FeaturedProducts.scss";
import Card from "../Card/Card";
import CardSkeleton from "../Card/CardSkeleton";
import useFetch from "../../hooks/useFetch";

// One homepage row of products.
//
// `query` is passed straight to /products, so a row is defined by whatever
// that endpoint can already filter on: `{ type: "featured" }` for the
// merchandising rows, `{ eventStage: "any" }` for the events row. The
// heading and blurb are props because they were hardcoded to a
// merchandise pitch and an `{type} products` heading, which read as
// "events products" the moment a third row existed.
const FeaturedProducts = ({ title, description, query, emptyText }) => {
  const { data, loading, error } = useFetch("/products", query);

  // A row with nothing in it is worse than no row: the heading and blurb
  // promise content that isn't there, and on the homepage that reads as
  // broken rather than empty. Events in particular start out with no
  // listings at all.
  if (!loading && !error && data?.length === 0 && !emptyText) return null;

  return (
    <div className="featuredProducts">
      <div className="top">
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="bottom">
        {error ? (
          "Something went wrong!"
        ) : loading ? (
          Array.from({ length: 4 }).map((_, i) => <CardSkeleton key={i} />)
        ) : data?.length === 0 ? (
          <p className="featuredProductsEmpty">{emptyText}</p>
        ) : (
          data?.map((item) => <Card item={item} key={item.id} />)
        )}
      </div>
    </div>
  );
};

export default FeaturedProducts;
