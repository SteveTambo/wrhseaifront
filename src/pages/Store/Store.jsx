// @ts-nocheck
import React, { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useAccountQueryKey } from "../../lib/accountQueryScope";
import { useQuery } from "@tanstack/react-query";
import ErrorState from "../../components/ErrorState/ErrorState";
import Skeleton from "react-loading-skeleton";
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
import { cachedCountry, detectCountry } from "../../lib/detectCountry";
import { cloudinarySrcSet, cloudinaryUrl } from "../../lib/cloudinaryImage";
import useHydratedAuth from "../../hooks/useHydratedAuth";
import ReportModal from "../../components/ReportModal/ReportModal";
import Donate from "../../components/Donate/Donate";
import useDocumentMeta from "../../hooks/useDocumentMeta";
import { storeDescription } from "../../lib/seoText";
import useAppManifest from "../../hooks/useAppManifest";
import { storeManifestHref } from "../../lib/storeManifest";
import { groupStoreCategories } from "../../lib/storeCategories";
import "./Store.scss";

const STORE_REPORT_REASONS = [
  "Suspected scam",
  "Counterfeit or prohibited items",
  "Misleading store info",
  "Inappropriate content",
];

const StoreAreaNav = ({ storeAreas, currentAreaSlug, onSelect }) => (
  <nav className="cinemaSections" aria-label="Store areas">
    <span className="cinemaSectionsLabel">Explore this store</span>
    <div className="cinemaSectionsTabs">
      {storeAreas.map((area) => {
        const label =
          area.slug === "cinema"
            ? "Movies & screenings"
            : area.slug === "food"
              ? "Snacks & drinks"
              : area.name;
        return (
          <button
            type="button"
            key={area.id}
            aria-pressed={currentAreaSlug === area.slug}
            onClick={() => onSelect(area.slug)}
          >
            {label}
          </button>
        );
      })}
    </div>
    {storeAreas.some((area) => area.slug === "food") && (
      <p>Tickets and snacks use separate checkouts.</p>
    )}
  </nav>
);

// A store's page. Category and sub-category filters are page state, not
// routes: category tiles are single-select, sub-category chips multi-select.
const Store = () => {
  const { tenantSlug, shareToken } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  // null means no price cap.
  const [maxPrice, setMaxPrice] = useState(null);
  const [sort, setSort] = useState("asc");
  // Single category (tiles act as tabs); sub-categories stay multi-select.
  const [activeCategoryId, setActiveCategoryId] = useState(null);
  const [selectedSubCats, setSelectedSubCats] = useState([]);
  const [activeAreaSlug, setActiveAreaSlug] = useState(null);
  const [showReportModal, setShowReportModal] = useState(false);

  const { isAuthenticated } = useHydratedAuth();

  const handleMessageMerchant = () => {
    // The button shows before the store loads; store.id would throw.
    if (!store?.id) return;
    if (!isAuthenticated) {
      navigate("/login", { state: { from: location } });
      return;
    }
    navigate(`/messages?storeId=${store.id}`);
  };

  const storePath = shareToken
    ? `/store/private/${shareToken}`
    : `/store/${tenantSlug}`;

  // Category ids are per store, and the route keeps this component mounted
  // when moving between stores (the map links straight to another store).
  // A carried-over filter matched nothing in the new store.
  useEffect(() => {
    setActiveAreaSlug(null);
    setActiveCategoryId(null);
    setSelectedSubCats([]);
  }, [storePath]);

  // A local store outside the buyer's country returns 404 like a missing
  // one, which the error branch already handles. Wait for the country before
  // fetching.
  const [buyerCountry, setBuyerCountry] = useState(() =>
    cachedCountry()?.toUpperCase(),
  );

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

  // A private link shared before the store went public: send the visitor to
  // the public page rather than showing a private copy of a listed store.
  useEffect(() => {
    if (
      shareToken &&
      store?.isPublic === true &&
      store?.status === "APPROVED"
    ) {
      navigate(`/store/${store.tenantSlug}`, { replace: true });
    }
  }, [shareToken, store, navigate]);

  const ownStoreQuery = useQuery({
    queryKey: useAccountQueryKey(["my-store-profile-for-store-owner-check"]),
    // Only adds owner controls. A missing cookie here (an in-app browser,
    // say) must not sign the user out of a page anyone can browse.
    queryFn: () => fetchMyStoreProfile({ keepSession: true }),
    enabled: Boolean(isAuthenticated && store?.tenantSlug),
    retry: false,
  });

  // Same text the prerendered HTML carries (scripts/prerender.mjs).
  useDocumentMeta({
    title: store?.name,
    description: storeDescription({
      name: store?.name,
      description: store?.description,
      city: store?.locationCity,
      country: store?.locationCountry,
      areaName: (store?.area || store?.areas?.[0])?.name,
    }),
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

  // A private store's categories are only listed for its share link, as
  // its products are.
  const catalogParams = {
    tenantSlug: storeTenantSlug,
    ...(shareToken ? { shareToken } : {}),
    sort: "title:asc",
  };
  const categoriesQuery = useQuery({
    queryKey: ["categories", { tenantSlug: storeTenantSlug, shareToken }],
    queryFn: () => fetchCatalog("/categories", catalogParams),
    enabled: !!storeTenantSlug,
    retry: false,
  });
  const subCategoriesQuery = useQuery({
    queryKey: ["subCategories", { tenantSlug: storeTenantSlug, shareToken }],
    queryFn: () => fetchCatalog("/sub-categories", catalogParams),
    enabled: !!storeTenantSlug,
    retry: false,
  });
  const categories = categoriesQuery.data;
  const subCategories = subCategoriesQuery.data;
  const storeAreas = store?.areas || [];
  const hasCinemaArea = storeAreas.some((area) => area.slug === "cinema");
  const primaryArea =
    storeAreas.find((area) => Number(area.id) === Number(store?.areaId)) ||
    store?.area ||
    storeAreas[0];
  const activeStoreArea =
    storeAreas.find((area) => area.slug === activeAreaSlug) || primaryArea;
  const currentAreaSlug = activeStoreArea?.slug || "cinema";
  const scopedCategories =
    hasCinemaArea && activeStoreArea?.id != null
      ? categories?.filter(
          (category) =>
            category.areaId == null ||
            Number(category.areaId) === Number(activeStoreArea.id),
        )
      : categories;
  const visibleCategories = groupStoreCategories(scopedCategories);
  const selectedCategory = visibleCategories.find(
    (category) => String(category.id) === String(activeCategoryId),
  );

  if (storeError) {
    // Only a 404 means the store is gone; a dropped connection or a server
    // error is worth retrying rather than reporting as a missing store.
    const missing = storeQuery.error?.response?.status === 404;
    if (!missing && storeQuery.error?.response?.status !== 403) {
      return (
        <div className="storePage storeNotFound">
          <ErrorState message="We couldn't load this store right now.">
            <button type="button" onClick={() => storeQuery.refetch()}>
              Try again
            </button>
          </ErrorState>
        </div>
      );
    }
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
            srcSet={cloudinarySrcSet(store.bannerUrl, [800, 1200, 1600])}
            sizes="100vw"
            alt=""
            aria-hidden="true"
            fetchPriority="high"
            decoding="async"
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
            <h1>{store?.name || <Skeleton width={220} />}</h1>
            {store?.description && <p>{store.description}</p>}
            <div className="storeContactActions">
              <button
                type="button"
                className="storeContact storeContactTrigger"
                onClick={handleMessageMerchant}
                disabled={!store?.id}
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
            {/* Not on your own store: the API refuses it (REPORT_OWN_STORE). */}
            {isAuthenticated && store?.id && !canAddCategory && (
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

      {hasCinemaArea && (
        <StoreAreaNav
          storeAreas={storeAreas}
          currentAreaSlug={currentAreaSlug}
          onSelect={(slug) => {
            setActiveAreaSlug(slug);
            setActiveCategoryId(null);
            setSelectedSubCats([]);
          }}
        />
      )}
      <CategoryCarousel
        categories={visibleCategories}
        loading={categories === undefined && !categoriesQuery.isError}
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
            areaSlug={hasCinemaArea ? currentAreaSlug : undefined}
            categories={
              activeCategoryId !== null
                ? selectedCategory?.categoryIds || [activeCategoryId]
                : []
            }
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
