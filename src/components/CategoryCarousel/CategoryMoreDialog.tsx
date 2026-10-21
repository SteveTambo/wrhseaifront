import CategoryOutlinedIcon from "@mui/icons-material/CategoryOutlined";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import SharedDialog from "../SharedDialog/SharedDialog";
import { useTranslation } from "../../i18n";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import type { CarouselCategory, CategoryId } from "./CategoryCarousel";

// The categories that did not fit in the strip. Built on SharedDialog like the
// app's other modals, so Escape, a backdrop click and Android back all close it
// and focus stays inside while it is open.
export default function CategoryMoreDialog({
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
    <SharedDialog
      open
      onClose={onClose}
      aria-labelledby="categoryMoreTitle"
      slotProps={{ paper: { className: "categoryMoreDialog" } }}
    >
      <div className="categoryMoreHeader">
        <span className="categoryMoreIcon" aria-hidden="true">
          <CategoryOutlinedIcon fontSize="small" />
        </span>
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
        {categories.map((item) => {
          const active = activeId === item.id;
          const title = String(item.title ?? "");
          return (
            <button
              type="button"
              key={item.id}
              className={`categoryMoreOption${active ? " categoryMoreOption--active" : ""}`}
              aria-pressed={active}
              onClick={() => {
                onSelect(active ? null : item.id);
                onClose();
              }}
            >
              <span className="categoryMoreThumb" aria-hidden="true">
                {item.img ? (
                  <img
                    src={cloudinaryUrl(item.img, 96)}
                    alt=""
                    loading="lazy"
                  />
                ) : (
                  title.charAt(0).toUpperCase()
                )}
              </span>
              <span className="categoryMoreName">{title}</span>
              {active && (
                <CheckRoundedIcon
                  className="categoryMoreCheck"
                  fontSize="small"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>
    </SharedDialog>
  );
}
