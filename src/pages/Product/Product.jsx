import React from "react";
import "./Product.scss";
import AddShoppingCartIcon from "@mui/icons-material/AddShoppingCart";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import BalanceIcon from "@mui/icons-material/Balance";
import useFetch from "../../hooks/useFetch";
import { useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { addToCart } from "../../redux/cartReducer";
import { LinearProgress } from "@mui/material";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

const Product = () => {
  const id = useParams().id;
  const [selectedImg, setSelectedImg] = React.useState("img");

  const dispatch = useDispatch();
  const cartProducts = useSelector((state) => state.cart.products);
  const { data, loading, error } = useFetch(`/products/${id}?populate=*`);

  console.log("Product Data:", data);

  const handleAddToCart = () => {
    const alreadyInCart = cartProducts.some((item) => item.id === data.id);

    if (alreadyInCart) {
      toast.error("You can only add one of each product to your cart.", {
        containerId: "product-toast",
      });
      return;
    }

    dispatch(
      addToCart({
        id: data.id,
        title: data.title,
        desc: data.description,
        price: data.price,
        img: data.img,
        isConsignment: data.isConsignment,
        supplierWallet: data.supplierWallet,
        quantity: 1,
      }),
    );

    console.log(data);

    toast.success(`${data.title} added to cart!`, {
      containerId: "product-toast",
    });
  };

  return (
    <div className="product">
      {loading ? (
        <div className="product-loading">
          <LinearProgress />
        </div>
      ) : (
        <>
          <div className="left">
            <div className="images">
              <img
                src={data?.img || ""}
                alt=""
                onClick={() => setSelectedImg("img")}
              />
              <img
                src={data?.img2 || data?.img || ""}
                alt=""
                onClick={() => setSelectedImg("img2")}
              />
            </div>

            <div className="mainImg">
              <img src={data?.[selectedImg] || data?.img || ""} alt="" />
            </div>
          </div>

          <div className="right">
            <h1>{data?.title}</h1>
            <span className="price">$USDC{data?.price}</span>
            <p>{data?.description}</p>

            {data?.quantity > 0 ? (
              <button className="add" onClick={handleAddToCart}>
                <AddShoppingCartIcon /> ADD TO CART
              </button>
            ) : (
              <span className="out-of-stock">No Units Available</span>
            )}

            <div className="info">
              <span>Vendor: {data?.vendor}</span>
              <span>Product Type: T-Shirt</span>
              <span>Tag: T-Shirt, Women, Top</span>
            </div>

            <hr />
          </div>
        </>
      )}

      <ToastContainer
        containerId="product-toast"
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        pauseOnHover
        draggable
        theme="colored"
      />
    </div>
  );
};

export default Product;
