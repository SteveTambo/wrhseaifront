import { useRef, useState } from "react";
import { useTranslation } from "../../i18n";
import WestOutlinedIcon from "@mui/icons-material/WestOutlined";
import EastOutlinedIcon from "@mui/icons-material/EastOutlined";
import Skeleton from "react-loading-skeleton";
import "./CategoryCarousel.scss";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import { generatedCategoryArtwork } from "./categoryArtwork";
import type { CategoryArtwork } from "./categoryArtwork";

type CategoryId = string | number;

interface CarouselCategory {
  id: CategoryId;
  title?: string | null;
  img?: string | null;
  isPlaceholder?: false;
  [key: string]: unknown;
}

interface PlaceholderCategory {
  id: string;
  title: string;
  isPlaceholder: true;
}

type DisplayCategory = CarouselCategory | PlaceholderCategory;

interface CategoryCarouselProps {
  categories?: CarouselCategory[];
  activeId: CategoryId | null;
  onSelect: (id: CategoryId | null) => void;
  onAddCategory?: () => void;
  variant?: "store" | "area";
  canAddCategory?: boolean;
  loading?: boolean;
}

interface CategoryTileProps {
  item: DisplayCategory;
  artwork?: CategoryArtwork;
  isPlaceholder: boolean;
  isAddPlaceholder: boolean;
  prioritizeImage: boolean;
  activeId: CategoryId | null;
  onSelect: (id: CategoryId | null) => void;
  onAddCategory?: () => void;
}

// Scrolling strip of category tiles above a product list, shared by Store
// and Area. Tiles toggle a filter; "All" comes first to clear it.
const CATEGORY_SCROLL_STEP = 340;
const MIN_CATEGORY_SLOT_COUNT = 4;
const MAX_CATEGORY_TILES = 6;
const ALL_CATEGORY_ARTWORK = "/img/category-muse-11.webp";
const COMING_SOON_ARTWORK = "/img/category-muse-12.webp";

function assignCategoryArtwork(
  carouselCategories: CarouselCategory[],
  displayCategories: DisplayCategory[],
  showAddPlaceholder: boolean,
) {
  const usedArtworkNumbers = new Set<number>();
  const usedImageSources = new Set<string>([ALL_CATEGORY_ARTWORK]);
  const artworkByCategory = new Map<CarouselCategory, CategoryArtwork>();
  const artworkByPlaceholder = new Map<DisplayCategory, CategoryArtwork>();

  carouselCategories.forEach((item, categoryPosition) => {
    const sourceKey = item.img ? String(item.img).trim().toLowerCase() : null;
    const source = item.img ? cloudinaryUrl(item.img, 320) : null;

    if (source && sourceKey && !usedImageSources.has(sourceKey)) {
      usedImageSources.add(sourceKey);
      const generatedArtworkMatch = sourceKey.match(
        /category-muse-(\d{2})\.webp$/,
      );
      if (generatedArtworkMatch) {
        usedArtworkNumbers.add(Number(generatedArtworkMatch[1]));
      }
      artworkByCategory.set(item, { src: source, variation: 0 });
      return;
    }

    artworkByCategory.set(
      item,
      generatedCategoryArtwork(item, categoryPosition, usedArtworkNumbers),
    );
  });

  displayCategories.forEach((item, categoryPosition) => {
    if (!item.isPlaceholder || showAddPlaceholder) return;

    if (!usedImageSources.has(COMING_SOON_ARTWORK)) {
      usedImageSources.add(COMING_SOON_ARTWORK);
      artworkByPlaceholder.set(item, {
        src: COMING_SOON_ARTWORK,
        variation: 0,
      });
      return;
    }

    artworkByPlaceholder.set(
      item,
      generatedCategoryArtwork(
        item,
        carouselCategories.length + categoryPosition,
        usedArtworkNumbers,
      ),
    );
  });

  return { artworkByCategory, artworkByPlaceholder };
}

function CategoryTile({
  item,
  artwork,
  isPlaceholder,
  isAddPlaceholder,
  prioritizeImage,
  activeId,
  onSelect,
  onAddCategory,
}: CategoryTileProps) {
  const { t } = useTranslation();
  if (isPlaceholder) {
    return (
      <button
        type="button"
        key={item.id}
        className={`categoryTile categoryTile--placeholder ${
          isAddPlaceholder
            ? "categoryTile--placeholder-add"
            : "categoryTile--placeholder-area"
        }`}
        onClick={isAddPlaceholder ? onAddCategory : undefined}
        disabled={!isAddPlaceholder}
        aria-label={item.title ?? "Category"}
      >
        {!isAddPlaceholder && (
          <img
            src={artwork?.src}
            alt=""
            loading={prioritizeImage ? "eager" : "lazy"}
            fetchPriority={prioritizeImage ? "high" : "auto"}
            decoding="async"
          />
        )}
        {isAddPlaceholder ? (
          <span
            className="categoryTilePlaceholder categoryTilePlaceholder--add"
            aria-hidden="true"
          >
            +
          </span>
        ) : (
          <span className="categoryTileLabel">
            {t("categories.comingSoon")}
          </span>
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      key={item.id}
      className={`categoryTile ${activeId === item.id ? "categoryTile--active" : ""}`}
      onClick={() => onSelect(activeId === item.id ? null : item.id)}
    >
      <img
        src={artwork?.src}
        style={
          artwork?.variation
            ? {
                filter: `hue-rotate(${(artwork.variation * 47) % 360}deg) saturate(1.15)`,
                objectPosition: `${(artwork.variation * 37) % 100}% ${(artwork.variation * 53) % 100}%`,
              }
            : undefined
        }
        alt=""
        loading={prioritizeImage ? "eager" : "lazy"}
        fetchPriority={prioritizeImage ? "high" : "auto"}
        decoding="async"
      />
      {(!("img" in item) || !item.img) && (
        <span className="categoryTileBrand" aria-hidden="true">
          WRHSE
        </span>
      )}
      <span className="categoryTileLabel">{item.title}</span>
    </button>
  );
}

function CategoryMoreDialog({
  categories,
  activeId,
  onSelect,
  onClose,
}: {
  categories: CarouselCategory[];
  activeId: CategoryId | null;
  onSelect: (id: CategoryId | null) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="categoryMoreBackdrop">
      <section
        className="categoryMoreDialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="categoryMoreTitle"
      >
        <div className="categoryMoreHeader">
          <h2 id="categoryMoreTitle">{t("categories.more")}</h2>
          <button
            type="button"
            className="categoryMoreClose"
            aria-label={t("categories.closeList")}
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <div className="categoryMoreList">
          {categories.map((item) => (
            <button
              type="button"
              key={item.id}
              className="categoryMoreOption"
              onClick={() => {
                onSelect(activeId === item.id ? null : item.id);
                onClose();
              }}
            >
              {item.title}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

const CategoryCarousel = ({
  categories,
  activeId,
  onSelect,
  onAddCategory,
  variant = "store",
  canAddCategory = true,
  // True while the categories are still being fetched, so the strip shows
  // placeholders instead of tiles that claim there are none ("Coming Soon").
  loading = false,
}: CategoryCarouselProps) => {
  const { t } = useTranslation();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [showMoreCategories, setShowMoreCategories] = useState(false);
  const visibleCategories = categories || [];
  const carouselCategories = visibleCategories.slice(0, MAX_CATEGORY_TILES);
  const moreCategories = visibleCategories.slice(MAX_CATEGORY_TILES);
  const maxFilledSlots = Math.max(
    MIN_CATEGORY_SLOT_COUNT,
    carouselCategories.length,
  );
  const isAreaVariant = variant === "area";
  const showAddPlaceholder = !isAreaVariant && canAddCategory;
  const displayCategories: DisplayCategory[] = [
    ...carouselCategories,
    ...Array.from(
      { length: Math.max(0, maxFilledSlots - carouselCategories.length) },
      (_, index) => ({
        id: isAreaVariant
          ? `area-category-placeholder-${index}`
          : `add-category-placeholder-${index}`,
        title: showAddPlaceholder
          ? t("categories.addCategory")
          : t("categories.comingSoon"),
        isPlaceholder: true as const,
      }),
    ),
  ];
  const { artworkByCategory, artworkByPlaceholder } = assignCategoryArtwork(
    carouselCategories,
    displayCategories,
    showAddPlaceholder,
  );

  const scroll = (direction: -1 | 1) => {
    scrollerRef.current?.scrollBy({
      left: direction * CATEGORY_SCROLL_STEP,
      behavior: "smooth",
    });
  };

  return (
    <div
      className={`categoryCarousel ${isAreaVariant ? "categoryCarousel--area" : ""}`}
    >
      <div className="categoryCarouselTiles">
        {displayCategories.length > 3 && (
          <button
            type="button"
            className="categoryCarouselNav categoryCarouselNav--prev"
            aria-label={t("categories.scrollLeft")}
            onClick={() => scroll(-1)}
          >
            <WestOutlinedIcon fontSize="inherit" />
          </button>
        )}
        <div
          className="categoryCarouselTrack"
          ref={scrollerRef}
          role="group"
          aria-label={t("categories.carouselLabel")}
        >
          <button
            type="button"
            className={`categoryTile categoryTile--all ${activeId === null ? "categoryTile--active" : ""}`}
            onClick={() => onSelect(null)}
          >
            <img
              src={ALL_CATEGORY_ARTWORK}
              alt=""
              loading="eager"
              decoding="async"
            />
            <span className="categoryTileBrand" aria-hidden="true">
              WRHSE
            </span>
            <span className="categoryTileLabel">All</span>
          </button>
          {loading &&
            Array.from({ length: MIN_CATEGORY_SLOT_COUNT }).map((_, index) => (
              <span
                key={`category-skeleton-${index}`}
                className="categoryTile categoryTile--skeleton"
                aria-hidden="true"
              >
                <Skeleton width="100%" height="100%" />
              </span>
            ))}
          {!loading &&
            displayCategories.map((item, index) => (
              <CategoryTile
                key={item.id}
                item={item}
                artwork={
                  item.isPlaceholder === true
                    ? artworkByPlaceholder.get(item)
                    : artworkByCategory.get(item)
                }
                isPlaceholder={item.isPlaceholder === true}
                isAddPlaceholder={showAddPlaceholder}
                prioritizeImage={index === 0}
                activeId={activeId}
                onSelect={onSelect}
                onAddCategory={onAddCategory}
              />
            ))}
          {!loading && moreCategories.length > 0 && (
            <button
              type="button"
              className={`categoryTile categoryTile--see-more ${
                moreCategories.some((item) => item.id === activeId)
                  ? "categoryTile--active"
                  : ""
              }`}
              onClick={() => setShowMoreCategories(true)}
              aria-haspopup="dialog"
              aria-expanded={showMoreCategories}
            >
              <span className="categoryTileSeeMoreTitle">
                {t("categories.seeMore")}
              </span>
              <span className="categoryTileSeeMoreCount">
                {t("categories.moreCount", { count: moreCategories.length })}
              </span>
            </button>
          )}
        </div>
        {displayCategories.length > 3 && (
          <button
            type="button"
            className="categoryCarouselNav categoryCarouselNav--next"
            aria-label={t("categories.scrollRight")}
            onClick={() => scroll(1)}
          >
            <EastOutlinedIcon fontSize="inherit" />
          </button>
        )}
      </div>
      {showMoreCategories && (
        <CategoryMoreDialog
          categories={moreCategories}
          activeId={activeId}
          onSelect={onSelect}
          onClose={() => setShowMoreCategories(false)}
        />
      )}
    </div>
  );
};

export default CategoryCarousel;
