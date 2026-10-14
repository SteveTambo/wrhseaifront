// @ts-nocheck
import React from "react";
import CategoryPicker from "./CategoryPicker";
import ProductFlags from "./ProductFlags";
import SupplierWalletField from "./SupplierWalletField";
import { IconTag, IconAlignLeft, IconGrid } from "./ProductFormIcons";

const EVENT_STAGES = [
  { value: "upcoming", label: "Upcoming" },
  { value: "early_bird", label: "Early bird" },
  { value: "advance", label: "Advance" },
  { value: "sold_out", label: "Sold out" },
];

const ACCEPTED_PAYMENT_METHODS = [
  { value: "USDC", label: "USDC", hint: "USD-pegged checkout" },
  { value: "HBX", label: "$HBX", hint: "WRHSE token checkout" },
];

export default function ProductFormFields({
  isEditMode,
  form,
  setField,
  toggleId,
  storeLookupFailed,
  isEventListing,
  isCinemaListing = false,
  wasEventListing = false,
  isPublicStore,
  categories,
  subCategories,
  storeAreas,
  setChecked,
}) {
  return (
    <>
      {isEditMode ? (
        <div className="formSection">
          <div className="formSection__header">
            <span className="formSection__icon">
              <IconTag />
            </span>
            <span>
              <span className="formSection__title">Update product</span>
              <span className="formSection__caption">
                You can change the price, quantity, photos, and accepted payment
                methods.
              </span>
            </span>
          </div>
          <div className="formSection__grid">
            <div className="item">
              <label htmlFor="title">
                Title <span className="required">*</span>
              </label>
              <input
                id="title"
                type="text"
                placeholder="e.g. Oversized Logo Hoodie"
                value={form.title}
                readOnly
                required
              />
            </div>

            <div className="item">
              <label htmlFor="price">
                Price (USDC) <span className="required">*</span>
              </label>
              <input
                id="price"
                type="number"
                min={1}
                step="0.01"
                value={form.price}
                onChange={setField("price")}
                required
              />
            </div>

            <div className="item">
              <label htmlFor="quantity">
                {isCinemaListing
                  ? "Available places (managed automatically)"
                  : "Quantity in stock"}{" "}
                <span className="required">*</span>
              </label>
              <input
                id="quantity"
                type="number"
                min={0}
                step={1}
                value={isCinemaListing ? "" : form.quantity}
                disabled={isCinemaListing}
                onChange={setField("quantity")}
                required
              />
            </div>

            <div
              className="item checkboxGroup acceptedPaymentMethods"
              role="group"
              aria-labelledby="acceptedPaymentMethodsLabel"
            >
              <span className="groupLabel" id="acceptedPaymentMethodsLabel">
                Accepted payment currencies <span className="required">*</span>
              </span>
              <div className="checkboxList">
                {ACCEPTED_PAYMENT_METHODS.map((method) => (
                  <label
                    className="checkboxItem"
                    htmlFor={`accepted-payment-${method.value}`}
                    aria-label={method.label}
                    key={method.value}
                  >
                    <input
                      id={`accepted-payment-${method.value}`}
                      type="checkbox"
                      value={method.value}
                      checked={form.acceptedPaymentMethods.includes(
                        method.value,
                      )}
                      onChange={toggleId("acceptedPaymentMethods")}
                    />
                    <span>
                      <strong>{method.label}</strong>
                      <small>{method.hint}</small>
                    </span>
                  </label>
                ))}
              </div>
              <span className="fieldHint">
                HBX appears at checkout only when this listing accepts it.
              </span>
            </div>
            {form.categoryIds.length === 0 && storeAreas.length > 1 && (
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
                    <option
                      value={area.id}
                      key={area.id}
                      disabled={
                        (isEditMode &&
                          (area.slug === "events") !== wasEventListing) ||
                        (area.slug === "cinema") !== isCinemaListing
                      }
                    >
                      {area.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          {form.isConsignment && (
            <SupplierWalletField
              value={form.supplierWallet}
              setField={setField}
              hint="The supplier's Solana wallet; their share of each sale is paid to it."
            />
          )}
        </div>
      ) : (
        <>
          <div className="formSection">
            <div className="formSection__header">
              <span className="formSection__icon">
                <IconTag />
              </span>
              <span>
                <span className="formSection__title">Product basics</span>
                <span className="formSection__caption">
                  What shoppers see first
                </span>
              </span>
            </div>
            <div className="formSection__grid">
              <div className="item">
                <label htmlFor="title">
                  Title <span className="required">*</span>
                </label>
                <input
                  id="title"
                  type="text"
                  placeholder="e.g. Oversized Logo Hoodie"
                  value={form.title}
                  onChange={setField("title")}
                  required
                />
              </div>

              <div className="item">
                <label htmlFor="price">
                  Price (USDC) <span className="required">*</span>
                </label>
                <input
                  id="price"
                  type="number"
                  min={1}
                  step="0.01"
                  value={form.price}
                  onChange={setField("price")}
                  required
                />
              </div>

              {/* Required: a blank saved as no stock, so the listing went
                    up looking fine and could never be bought. */}
              <div className="item">
                <label htmlFor="quantity">
                  {isCinemaListing
                    ? "Available places (managed automatically)"
                    : "Quantity in stock"}{" "}
                  <span className="required">*</span>
                </label>
                <input
                  id="quantity"
                  type="number"
                  min={0}
                  step={1}
                  value={isCinemaListing ? "" : form.quantity}
                  disabled={isCinemaListing}
                  onChange={setField("quantity")}
                  required
                />
              </div>

              <div className="item">
                <label htmlFor="vendor">Vendor / brand</label>
                <input
                  id="vendor"
                  type="text"
                  value={form.vendor}
                  onChange={setField("vendor")}
                />
              </div>

              <div
                className="item checkboxGroup acceptedPaymentMethods"
                role="group"
                aria-labelledby="acceptedPaymentMethodsLabel"
              >
                <span className="groupLabel" id="acceptedPaymentMethodsLabel">
                  Accepted payment currencies{" "}
                  <span className="required">*</span>
                </span>
                <div className="checkboxList">
                  {ACCEPTED_PAYMENT_METHODS.map((method) => (
                    <label
                      className="checkboxItem"
                      htmlFor={`accepted-payment-${method.value}`}
                      aria-label={method.label}
                      key={method.value}
                    >
                      <input
                        id={`accepted-payment-${method.value}`}
                        type="checkbox"
                        value={method.value}
                        checked={form.acceptedPaymentMethods.includes(
                          method.value,
                        )}
                        onChange={toggleId("acceptedPaymentMethods")}
                      />
                      <span>
                        <strong>{method.label}</strong>
                        <small>{method.hint}</small>
                      </span>
                    </label>
                  ))}
                </div>
                <span className="fieldHint">
                  HBX appears at checkout only when this listing accepts it.
                </span>
              </div>

              {storeLookupFailed && (
                <div className="item">
                  <p className="productFormWarning">
                    Couldn&apos;t load your store profile, so ticket settings
                    aren&apos;t available. If this is an events store, reload
                    before saving, or the listing will sell without issuing
                    tickets.
                  </p>
                </div>
              )}

              {!isEditMode && isEventListing ? (
                <>
                  <div className="item">
                    <label htmlFor="eventDate">
                      Event end date <span className="required">*</span>
                    </label>
                    <input
                      id="eventDate"
                      type="date"
                      value={form.eventDate}
                      onChange={setField("eventDate")}
                      required
                    />
                    <span className="fieldHint">
                      Shown on each ticket and used to protect post-event
                      admission records. Check it carefully: it can&apos;t be
                      changed after publishing.
                    </span>
                  </div>
                  <div className="item">
                    <label htmlFor="eventStage">Ticket stage</label>
                    <select
                      id="eventStage"
                      value={form.eventStage}
                      onChange={setField("eventStage")}
                    >
                      {EVENT_STAGES.map((stage) => (
                        <option key={stage.value} value={stage.value}>
                          {stage.label}
                        </option>
                      ))}
                    </select>
                    <span className="fieldHint">
                      Shown on the listing so buyers can see where the sale has
                      got to.
                    </span>
                  </div>
                </>
              ) : (
                <div className="item">
                  <label htmlFor="type">Listing type</label>
                  <select
                    id="type"
                    value={form.type}
                    onChange={setField("type")}
                    disabled={isPublicStore !== true}
                  >
                    <option value="normal">Normal</option>
                    <option value="featured">Featured</option>
                    <option value="trending">Trending</option>
                  </select>
                  {isPublicStore !== true && (
                    <span className="fieldHint">
                      Private stores use Normal listings.
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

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
                      {subCategories.map((s) => (
                        <label className="checkboxItem" key={s.id}>
                          <input
                            type="checkbox"
                            value={s.id}
                            checked={form.subCategoryIds.includes(String(s.id))}
                            onChange={toggleId("subCategoryIds")}
                          />
                          {s.title}
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {form.categoryIds.length === 0 && storeAreas.length > 1 && (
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

          <ProductFlags
            form={form}
            setChecked={setChecked}
            setField={setField}
          />
        </>
      )}
    </>
  );
}
