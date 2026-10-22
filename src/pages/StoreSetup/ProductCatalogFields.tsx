import React from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import CategoryPicker from "./CategoryPicker";
import { IconAlignLeft, IconGrid } from "./ProductFormIcons";
import type {
  ProductFormFieldsProps,
  SetProductField,
  ToggleProductId,
} from "./ProductFormFields.types";

interface ProductCatalogFieldsProps {
  form: ProductFormFieldsProps["form"];
  categories: ProductFormFieldsProps["categories"];
  subCategories: ProductFormFieldsProps["subCategories"];
  storeAreas: ProductFormFieldsProps["storeAreas"];
  setField: SetProductField;
  toggleId: ToggleProductId;
  showAreaPicker?: boolean;
}

export default function ProductCatalogFields(props: ProductCatalogFieldsProps) {
  const { t } = useTranslation();
  const {
    form,
    categories,
    subCategories,
    storeAreas,
    setField,
    toggleId,
    showAreaPicker = true,
  } = props;
  return (
    <>
      <div className="formSection">
        <div className="formSection__header">
          <span className="formSection__icon">
            <IconAlignLeft />
          </span>
          <span>
            <span className="formSection__title">
              {t("merchant.productCatalogFields.description")}
            </span>
            <span className="formSection__caption">
              {t("merchant.productCatalogFields.sellThePiece")}
            </span>
          </span>
        </div>
        <div className="formSection__grid">
          <div className="item description">
            <label htmlFor="description">
              {t("merchant.productCatalogFields.description")}
            </label>
            <textarea
              id="description"
              placeholder={t(
                "merchant.productCatalogFields.fabricFitSizingNotesAnything",
              )}
              value={form.description}
              onChange={setField("description")}
            />
          </div>
        </div>
      </div>

      {(categories.length > 0 || subCategories.length > 0) && (
        <div className="formSection">
          <div className="formSection__header">
            <span className="formSection__icon">
              <IconGrid />
            </span>
            <span>
              <span className="formSection__title">
                {t("merchant.productCatalogFields.categories")}
              </span>
              <span className="formSection__caption">
                {t("merchant.productCatalogFields.whereThisShowsUpIn")}
              </span>
            </span>
          </div>
          <div className="formSection__grid">
            {categories.length > 0 && (
              <div
                className="item checkboxGroup"
                role="group"
                aria-labelledby="productCategoriesLabel"
              >
                <span className="groupLabel" id="productCategoriesLabel">
                  {t("merchant.productCatalogFields.categories")}
                </span>
                <CategoryPicker
                  categories={categories}
                  areas={storeAreas}
                  selectedIds={form.categoryIds}
                  onToggle={toggleId("categoryIds")}
                />
              </div>
            )}
            {subCategories.length > 0 && (
              <div
                className="item checkboxGroup"
                role="group"
                aria-labelledby="productSubCategoriesLabel"
              >
                <span className="groupLabel" id="productSubCategoriesLabel">
                  {t("merchant.productCatalogFields.subCategories")}
                </span>
                <div className="checkboxList">
                  {subCategories.map((subCategory) => (
                    <label className="checkboxItem" key={subCategory.id}>
                      <input
                        type="checkbox"
                        value={subCategory.id}
                        checked={form.subCategoryIds.includes(
                          String(subCategory.id),
                        )}
                        onChange={toggleId("subCategoryIds")}
                      />
                      {subCategory.title}
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {showAreaPicker &&
        form.categoryIds.length === 0 &&
        storeAreas.length > 1 && (
          <div className="formSection">
            <div className="formSection__grid">
              <div className="item">
                <label htmlFor="productAreaId">
                  {t("merchant.productCatalogFields.storeArea")}{" "}
                  <span className="required">*</span>
                </label>
                <select
                  id="productAreaId"
                  value={form.areaId}
                  onChange={setField("areaId")}
                  required
                >
                  <option value="">
                    {t("merchant.productCatalogFields.chooseAnArea")}
                  </option>
                  {storeAreas.map((area) => (
                    <option value={area.id} key={area.id}>
                      {area.name}
                    </option>
                  ))}
                </select>
                <span className="fieldHint">
                  {t(
                    "merchant.productCatalogFields.chooseWhereAnUncategorisedProduct",
                  )}
                </span>
              </div>
            </div>
          </div>
        )}
    </>
  );
}
