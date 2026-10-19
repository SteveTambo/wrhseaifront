import { useState, type ChangeEventHandler } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { groupByArea } from "../../lib/groupByArea";
import type { MerchantCategory } from "../../api/storeCatalogSchemas";
import type { StoreAreas } from "./ProductFormFields.types";

interface CategoryPickerProps {
  categories: MerchantCategory[];
  areas?: StoreAreas | null;
  selectedIds: string[];
  onToggle: ChangeEventHandler<HTMLInputElement>;
}

interface CategoryGroup {
  key: string | number | undefined;
  label: string | undefined;
  items: MerchantCategory[];
}

// Category checkboxes for the product form. Multi-area stores get a toggle
// per area, since a category's area decides which area page the product
// appears on (wrhseapi's lib/categoryArea.js). Empty areas are skipped, and
// with fewer than two left it's a plain list.
//
// Switching areas only changes the view; ticked categories stay ticked and
// are counted on their area's toggle.
export default function CategoryPicker({
  categories,
  areas,
  selectedIds,
  onToggle,
}: CategoryPickerProps) {
  const { t } = useTranslation();
  const [activeKey, setActiveKey] = useState<string | number | undefined>();
  const groups = groupByArea(categories, areas)?.filter(
    (g) => g.items.length > 0,
  ) as CategoryGroup[] | null | undefined;

  const checkbox = (c: MerchantCategory) => (
    <label className="checkboxItem" key={c.id}>
      <input
        type="checkbox"
        value={c.id}
        checked={selectedIds.includes(String(c.id))}
        onChange={onToggle}
      />
      {c.title}
    </label>
  );

  if (!groups || groups.length < 2) {
    return <div className="checkboxList">{categories.map(checkbox)}</div>;
  }

  const tickedIn = (group: CategoryGroup) =>
    group.items.filter((category) => selectedIds.includes(String(category.id)))
      .length;
  // Until the merchant picks one: where the product already has a category
  // (editing an existing product), else the first area.
  const active =
    groups.find((g) => g.key === activeKey) ??
    groups.find((g) => tickedIn(g) > 0) ??
    groups[0];

  return (
    <>
      <div
        className="areaToggle"
        role="group"
        aria-label={t("merchant.categoryPicker.area")}
      >
        {groups.map((group) => {
          const ticked = tickedIn(group);
          const isActive = group.key === active.key;
          return (
            <button
              type="button"
              key={group.key}
              className={`areaToggle__option${isActive ? " areaToggle__option--active" : ""}`}
              aria-pressed={isActive}
              onClick={() => setActiveKey(group.key)}
            >
              {group.label}
              {ticked > 0 && (
                <span className="areaToggle__count">{ticked}</span>
              )}
            </button>
          );
        })}
      </div>
      <div className="checkboxList">{active.items.map(checkbox)}</div>
    </>
  );
}
