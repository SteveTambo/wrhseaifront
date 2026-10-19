import { useTranslation } from "../../i18n";
import type { CarouselCategory, CategoryId } from "./CategoryCarousel";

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
