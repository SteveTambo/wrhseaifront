import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import ErrorState from "../../components/ErrorState/ErrorState";
import List from "../../components/List/List";
import CategoryCarousel from "../../components/CategoryCarousel/CategoryCarousel";
import CatalogFilters from "../../components/CatalogFilters/CatalogFilters";
import useHydratedAuth from "../../hooks/useHydratedAuth";
import ReportModal from "../../components/ReportModal/ReportModal";
import useStorePageData from "./useStorePageData";
import StoreBanner from "./StoreBanner";
import { asApiError } from "../../lib/apiErrorMessage";
import { useTranslation } from "../../i18n";
import "./Store.scss";

type StoreArea = { id: string | number; slug: string; name: string };

interface StoreAreaNavProps {
  storeAreas: StoreArea[];
  currentAreaSlug: string;
  onSelect: (slug: string) => void;
}

function StoreAreaNav({
  storeAreas,
  currentAreaSlug,
  onSelect,
}: StoreAreaNavProps) {
  const { t } = useTranslation();
  return (
    <nav className="cinemaSections" aria-label={t("store.areas")}>
      <span className="cinemaSectionsLabel">{t("store.explore")}</span>
      <div className="cinemaSectionsTabs">
        {storeAreas.map((area) => {
          const label =
            area.slug === "cinema"
              ? t("store.moviesScreenings")
              : area.slug === "food"
                ? t("store.snacksDrinks")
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
        <p>{t("store.separateCheckouts")}</p>
      )}
    </nav>
  );
}

function StoreLoadError({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  const status = asApiError(error).response?.status;
  if (status !== 404 && status !== 403) {
    return (
      <div className="storePage storeNotFound">
        <ErrorState message={t("store.loadError")}>
          <button type="button" onClick={onRetry}>
            {t("catalog.tryAgain")}
          </button>
        </ErrorState>
      </div>
    );
  }
  return <div className="storePage storeNotFound">{t("store.notFound")}</div>;
}

// A store's page. Category and sub-category filters are page state, not
// routes: category tiles are single-select, sub-category chips multi-select.
const Store = () => {
  const { t } = useTranslation();
  const { tenantSlug, shareToken } = useParams<{
    tenantSlug?: string;
    shareToken?: string;
  }>();
  const location = useLocation();
  const navigate = useNavigate();

  // null means no price cap.
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [sort, setSort] = useState("asc");
  // Single category (tiles act as tabs); sub-categories stay multi-select.
  const [activeCategoryId, setActiveCategoryId] = useState<
    string | number | null
  >(null);
  const [selectedSubCats, setSelectedSubCats] = useState<string[]>([]);
  const [activeAreaSlug, setActiveAreaSlug] = useState<string | null>(null);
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

  const storeData = useStorePageData({
    tenantSlug,
    shareToken,
    storePath,
    isAuthenticated,
    activeAreaSlug,
    activeCategoryId,
    navigate,
  });
  const {
    storeQuery,
    store,
    storeError,
    storeTenantSlug,
    canAddCategory,
    categoriesQuery,
    categories,
    subCategories,
    storeAreas,
    hasCinemaArea,
    currentAreaSlug,
    visibleCategories,
    selectedCategory,
  } = storeData;

  if (storeError) {
    return (
      <StoreLoadError
        error={storeQuery.error}
        onRetry={() => storeQuery.refetch()}
      />
    );
  }

  return (
    <div className="storePage">
      <StoreBanner
        store={store}
        canReport={Boolean(isAuthenticated && store?.id && !canAddCategory)}
        onMessage={handleMessageMerchant}
        onReport={() => setShowReportModal(true)}
      />

      {store?.id && (
        <ReportModal
          open={showReportModal}
          onClose={() => setShowReportModal(false)}
          targetType="STORE"
          targetId={store.id}
          title={t("store.reportTitle")}
          reasons={[
            t("store.reportReasons.suspectedScam"),
            t("store.reportReasons.counterfeit"),
            t("store.reportReasons.misleading"),
            t("store.reportReasons.inappropriate"),
          ]}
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
