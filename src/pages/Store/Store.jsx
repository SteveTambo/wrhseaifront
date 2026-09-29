// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React, { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";
import MessageOutlinedIcon from "@mui/icons-material/MessageOutlined";
import List from "../../components/List/List";
import CategoryCarousel from "../../components/CategoryCarousel/CategoryCarousel";
import CatalogFilters from "../../components/CatalogFilters/CatalogFilters";
import {
  fetchCatalog,
  fetchPrivateStore,
  fetchStore,
} from "../../api/marketplaceApi";
import { fetchMyStoreProfile } from "../../api/storeProfileApi";
import { detectCountry } from "../../lib/detectCountry";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import useHydratedAuth from "../../hooks/useHydratedAuth";
import ReportModal from "../../components/ReportModal/ReportModal";
import Donate from "../../components/Donate/Donate";
import useDocumentMeta from "../../hooks/useDocumentMeta";
import useAppManifest from "../../hooks/useAppManifest";
import { storeManifestHref } from "../../lib/storeManifest";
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
// used for maxPrice/sort), not separate routes: a buyer picks a category
// tile (single-select, like a tab) or a sub-category chip (multi-select)
// rather than navigating between category pages.
const Store = () => {
  const { tenantSlug, shareToken } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  // null = no cap (nothing sent to List.jsx's maxPrice param) — was
  // previously a large fixed number (100000) with no UI control at all,
  // silently sent on every request as a de facto "unlimited" stand-in.
  const [maxPrice, setMaxPrice] = useState(null);
  const [sort, setSort] = useState("asc");
  // Category is single-select (tiles read as tabs — "All" or exactly one
  // category), unlike sub-categories below, which stay multi-select
  // checkboxes since there's no tile UI replacing those.
  const [activeCategoryId, setActiveCategoryId] = useState(null);
  const [selectedSubCats, setSelectedSubCats] = useState([]);
  const [showReportModal, setShowReportModal] = useState(false);

  const { isAuthenticated } = useHydratedAuth();

  const handleMessageMerchant = () => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: location } });
      return;
    }
    navigate(`/messages?storeId=${store.id}`);
  };

  const storePath = shareToken
    ? `/store/private/${shareToken}`
    : `/store/${tenantSlug}`;

  // A LOCAL store outside the buyer's own country 404s here exactly like
  // a nonexistent one (store.controller.js's findOne, deliberately — see
  // its comment) — the existing storeError branch below already covers
  // this with no extra UI needed, so this is only about not fetching
  // before the buyer's country is actually known.
  const [buyerCountry, setBuyerCountry] = useState(undefined);

  useEffect(() => {
    let cancelled = false;
    detectCountry().then((code) => {
      if (!cancelled) setBuyerCountry(code.toUpperCase());
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const storeQuery = useQuery({
    queryKey: [
      "store",
      shareToken ? { shareToken, buyerCountry } : { tenantSlug, buyerCountry },
    ],
    queryFn: () =>
      shareToken
        ? fetchPrivateStore(shareToken, { buyerCountry })
        : fetchStore(tenantSlug, { buyerCountry }),
    enabled: buyerCountry !== undefined,
    retry: false,
  });
  const store = storeQuery.data;
  const storeError = storeQuery.isError;

  const ownStoreQuery = useQuery({
    queryKey: ["my-store-profile-for-store-owner-check"],
    queryFn: fetchMyStoreProfile,
    enabled: Boolean(isAuthenticated && store?.tenantSlug),
    retry: false,
  });

  useDocumentMeta({
    title: store?.name,
    description:
      store?.description ||
      (store?.name
        ? `Shop ${store.name} on WRHSE. Pay in USDC from your own Solana wallet.`
        : undefined),
    path: storePath,
  });

  useAppManifest(
    store
      ? storeManifestHref({
          path: storePath,
          name: store.name,
          logoUrl: store.logoUrl,
        })
      : null,
  );

  const storeTenantSlug = store?.tenantSlug || tenantSlug;
  const canAddCategory =
    isAuthenticated && ownStoreQuery.data?.tenantSlug === storeTenantSlug;

  const categoriesQuery = useQuery({
    queryKey: ["categories", { tenantSlug: storeTenantSlug }],
    queryFn: () =>
      fetchCatalog("/categories", {
        tenantSlug: storeTenantSlug,
        sort: "title:asc",
      }),
    enabled: !!storeTenantSlug,
    retry: false,
  });
  const subCategoriesQuery = useQuery({
    queryKey: ["subCategories", { tenantSlug: storeTenantSlug }],
    queryFn: () =>
      fetchCatalog("/sub-categories", {
        tenantSlug: storeTenantSlug,
        sort: "title:asc",
      }),
    enabled: !!storeTenantSlug,
    retry: false,
  });
  const categories = categoriesQuery.data;
  const subCategories = subCategoriesQuery.data;

  if (storeError) {
    return (
      <div className="storePage storeNotFound">
        This store couldn't be found.
      </div>
    );
  }

  return (
    <div className="storePage">
      <div className="storeBanner">
        {store?.bannerUrl && (
          <img
            className="storeBannerImage"
            src={cloudinaryUrl(store.bannerUrl, 1600)}
            alt=""
            aria-hidden="true"
          />
        )}
        <div className="storeBannerContent">
          {store?.logoUrl && (
            <img
              className="storeLogo"
              src={cloudinaryUrl(store.logoUrl, 128)}
              alt={store.name || ""}
              loading="lazy"
              width={64}
              height={64}
            />
          )}
          <div>
            <h1>{store?.name || "…"}</h1>
            {store?.description && <p>{store.description}</p>}
            <div className="storeContactActions">
              <button
                type="button"
                className="storeContact storeContactTrigger"
                onClick={handleMessageMerchant}
              >
                <MessageOutlinedIcon fontSize="inherit" /> Message merchant
              </button>
            </div>
          </div>
          <div className="storeBannerActions">
            {store?.id && store.acceptsDonations && (
              <div className="storeDonation">
                <Donate store={store} />
                {store.donationReason && <span>{store.donationReason}</span>}
              </div>
            )}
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

      <CategoryCarousel
        categories={categories}
        activeId={activeCategoryId}
        onSelect={setActiveCategoryId}
        onAddCategory={() => navigate("/account/store/categories")}
        canAddCategory={canAddCategory}
      />

      <div className="storeBody">
        <div className="left">
          <CatalogFilters
            subCategories={subCategories}
            selectedSubCats={selectedSubCats}
            setSelectedSubCats={setSelectedSubCats}
            maxPrice={maxPrice}
            setMaxPrice={setMaxPrice}
            sort={sort}
            setSort={setSort}
          />
        </div>

        <div className="right">
          <List
            tenantSlug={storeTenantSlug}
            shareToken={shareToken}
            categories={activeCategoryId !== null ? [activeCategoryId] : []}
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
