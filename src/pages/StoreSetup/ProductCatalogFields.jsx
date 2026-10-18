import React from "react";
import CategoryPicker from "./CategoryPicker";
import { IconAlignLeft, IconGrid } from "./ProductFormIcons";

/** @param {{form:any,categories:any[],subCategories:any[],storeAreas:any[],setField:any,toggleId:any,showAreaPicker?:boolean}} props */
export default function ProductCatalogFields(props) {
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
            <span className="formSection__title">Description</span>
            <span className="formSection__caption">Sell the piece</span>
          </span>
        </div>
        <div className="formSection__grid">
          <div className="item description">
            <label htmlFor="description">Description</label>
            <textarea
              id="description"
              placeholder="Fabric, fit, sizing notes, anything a buyer should know."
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
              <span className="formSection__title">Categories</span>
              <span className="formSection__caption">
                Where this shows up in your catalog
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
                  Categories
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
                  Sub-categories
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
                  Store area <span className="required">*</span>
                </label>
                <select
                  id="productAreaId"
                  value={form.areaId}
                  onChange={setField("areaId")}
                  required
                >
                  <option value="">Choose an area</option>
                  {storeAreas.map((area) => (
                    <option value={area.id} key={area.id}>
                      {area.name}
                    </option>
                  ))}
                </select>
                <span className="fieldHint">
                  Choose where an uncategorised product should appear.
                </span>
              </div>
            </div>
          </div>
        )}
    </>
  );
}
