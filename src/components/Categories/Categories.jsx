import React from "react";
import "./Categories.scss";
import { Link } from "react-router-dom";

const Categories = () => {
  return (
    <div className="categories">
      <div className="col">
        <div className="row">
          <img src="/img/3.jpeg" alt="" />
          <button>
            <Link className="link" to="/products/1">
              Sale
            </Link>
          </button>
        </div>
        <div className="row">
          <img src="/img/4.jpeg" alt="" />
          <button>
            <Link className="link" to="/products/9">
              Women
            </Link>
          </button>
        </div>
      </div>
      <div className="col">
        <div className="row">
          <img src="/img/1.jpeg" alt="" />
          <button>
            <Link className="link" to="/products/1">
              Latest Trends
            </Link>
          </button>
        </div>
      </div>
      <div className="col col-l">
        <div className="row">
          <div className="col">
            <div className="row">
              <img src="/img/2.jpeg" alt="" />
              <button>
                <Link className="link" to="/products/1">
                  Sale
                </Link>
              </button>
            </div>
          </div>
          <div className="col">
            <div className="row">
              <img src="/img/3.jpeg" alt="" />
              <button>
                <Link className="link" to="/products/10">
                  Men
                </Link>
              </button>
            </div>
          </div>
        </div>
        <div className="row">
          <img src="/img/5.jpeg" alt="" />
          <button>
            <Link className="link" to="/products/1">
              Sale
            </Link>
          </button>
        </div>
      </div>
    </div>
  );
};

export default Categories;
