import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";
import MailOutlineIcon from "@mui/icons-material/MailOutline";
import List from "../../components/List/List";
import useFetch from "../../hooks/useFetch";
import { fetchStore } from "../../api/marketplaceApi";
import { selectIsAuthenticated } from "../../redux/authSlice";
import ReportModal from "../../components/ReportModal/ReportModal";
import "./Store.scss";

const STORE_REPORT_REASONS = [
  "Suspected scam",
  "Counterfeit or prohibited items",
  "Misleading store info",
  "Inappropriate content",
];

// A single store's own page within the shared marketplace — the "walk
// into this store" step of the mall analogy. Category/sub-category
// filtering here is entirely in-page state (same idiom List.jsx already
// used for maxPrice/sort), not separate routes: a buyer picks filters
// with checkboxes rather than navigating between category pages.
const Store = () => {
  const { tenantSlug } = useParams();

  const [store, setStore] = useState(null);
  const [storeError, setStoreError] = useState(false);
  const [maxPrice, setMaxPrice] = useState(100000);
  const [sort, setSort] = useState("asc");
  const [selectedCats, setSelectedCats] = useState([]);
  const [selectedSubCats, setSelectedSubCats] = useState([]);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showContact, setShowContact] = useState(false);

  const isAuthenticated = useSelector(selectIsAuthenticated);

  useEffect(() => {
    setStore(null);
    setStoreError(false);
    fetchStore(tenantSlug)
      .then(setStore)
      .catch(() => setStoreError(true));
  }, [tenantSlug]);

  const { data: categories } = useFetch("/categories", { tenantSlug, sort: "title:asc" });
  const { data: subCategories } = useFetch("/sub-categories", { tenantSlug, sort: "title:asc" });

  const toggle = (setter, list) => (e) => {
    const { value, checked } = e.target;
    setter(checked ? [...list, value] : list.filter((v) => v !== value));
  };

  if (storeError) {
    return <div className="storePage storeNotFound">This store couldn't be found.</div>;
  }

  return (
    <div className="storePage">
      <div className="storeBanner" style={store?.bannerUrl ? { backgroundImage: `url(${store.bannerUrl})` } : undefined}>
        <div className="storeBannerContent">
          {store?.logoUrl && <img className="storeLogo" src={store.logoUrl} alt="" />}
          <div>
            <h1>{store?.name || "…"}</h1>
            {store?.description && <p>{store.description}</p>}
            {store?.user?.email && (
              showContact ? (
                <a className="storeContact" href={`mailto:${store.user.email}`}>
                  <MailOutlineIcon fontSize="inherit" /> {store.user.email}
                </a>
              ) : (
                <button
                  type="button"
                  className="storeContact storeContactTrigger"
                  onClick={() => setShowContact(true)}
                >
                  <MailOutlineIcon fontSize="inherit" /> View contact details
                </button>
              )
            )}
          </div>
          {isAuthenticated && store?.id && (
            <button
              type="button"
              className="reportTrigger"
              onClick={() => setShowReportModal(true)}
            >
              <FlagOutlinedIcon fontSize="inherit" /> Report
            </button>
          )}
        </div>
      </div>

      {store?.id && (
        <ReportModal
          open={showReportModal}
          onClose={() => setShowReportModal(false)}
          targetType="STORE"
          targetId={store.id}
          title="Report Store"
          reasons={STORE_REPORT_REASONS}
        />
      )}

      <div className="storeBody">
        <div className="left">
          <div className="filterItem">
            <h2>Categories</h2>
            {categories?.map((item) => (
              <div className="inputItem" key={item.id}>
                <input
                  type="checkbox"
                  id={`cat-${item.id}`}
                  value={item.id}
                  onChange={toggle(setSelectedCats, selectedCats)}
                />
                <label htmlFor={`cat-${item.id}`}>{item.title}</label>
              </div>
            ))}
          </div>

          {subCategories?.length > 0 && (
            <div className="filterItem">
              <h2>Sub-categories</h2>
              {subCategories.map((item) => (
                <div className="inputItem" key={item.id}>
                  <input
                    type="checkbox"
                    id={`subcat-${item.id}`}
                    value={item.id}
                    onChange={toggle(setSelectedSubCats, selectedSubCats)}
                  />
                  <label htmlFor={`subcat-${item.id}`}>{item.title}</label>
                </div>
              ))}
            </div>
          )}

          <div className="filterItem">
            <h2>Sort by</h2>
            <div className="inputItem">
              <input
                type="radio"
                id="asc"
                value="asc"
                name="price"
                checked={sort === "asc"}
                onChange={() => setSort("asc")}
              />
              <label htmlFor="asc">Price (Lowest first)</label>
            </div>
            <div className="inputItem">
              <input
                type="radio"
                id="desc"
                value="desc"
                name="price"
                checked={sort === "desc"}
                onChange={() => setSort("desc")}
              />
              <label htmlFor="desc">Price (Highest first)</label>
            </div>
          </div>
        </div>

        <div className="right">
          <List
            tenantSlug={tenantSlug}
            categories={selectedCats}
            subCats={selectedSubCats}
            maxPrice={maxPrice}
            sort={sort}
          />
        </div>
      </div>
    </div>
  );
};

export default Store;
