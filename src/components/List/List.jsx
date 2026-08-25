import LinearProgress from "@mui/material/LinearProgress";
import Box from "@mui/material/Box";
import React from "react";
import "./List.scss";
import Card from "../Card/Card";
import useFetch from "../../hooks/useFetch";

const List = ({ subCats, maxPrice, sort, catId }) => {
  const { data, loading, error } = useFetch(
    `/products?populate=*&[filters][categories][id][$eq]=${catId}${subCats.map(
      (item) => `&[filters][sub_categories][id][$eq]=${item}`,
    )}&[filters][price][$lte]=${maxPrice}&sort=price:${sort}`,
  );

  console.log(data);

  return (
    <div className="list">
      {loading ? (
        <Box
          sx={{
            width: "100%",
            minHeight: "200px",
            display: "flex",
            alignItems: "center",
          }}
        >
          <LinearProgress
            sx={{
              width: "100%",
              height: 6,
              borderRadius: 3,
            }}
          />
        </Box>
      ) : (
        data?.map((item) => <Card item={item} key={item.id} />)
      )}
    </div>
  );
};

export default List;
