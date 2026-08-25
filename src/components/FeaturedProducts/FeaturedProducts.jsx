import LinearProgress from "@mui/material/LinearProgress";
import Box from "@mui/material/Box";
import React from "react";
import "./FeaturedProducts.scss";
import Card from "../Card/Card";
import { use } from "react";
import useFetch from "../../hooks/useFetch";

const FeaturedProducts = ({ type }) => {
  const { data, loading, error } = useFetch(
    `/products?populate=*&[filters][type][$eq]=${type}`,
  );
  console.log(data);

  return (
    <div className="featuredProducts">
      <div className="top">
        <h1>{type} products</h1>
        <p>
          Available merchandise pieces in association with different design
          houses and brands we have partnered with . Currently running
          promotions for purchase using USDC (or $HBX tokens) from ongoing
          giveaways
        </p>
      </div>
      <div className="bottom">
        {error ? (
          "Something went wrong!"
        ) : loading ? (
          <Box sx={{ width: "100%" }}>
            <LinearProgress />
          </Box>
        ) : (
          data?.map((item) => <Card item={item} key={item.id} />)
        )}
      </div>
    </div>
  );
};

export default FeaturedProducts;
