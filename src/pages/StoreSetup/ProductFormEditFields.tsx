import type { ProductDraft } from "./useProductDraft";
import type {
  MerchantCategory,
  MerchantSubCategory,
} from "../../api/storeCatalogSchemas";
import type {
  SetProductField,
  ToggleProductId,
  StoreAreas,
} from "./ProductFormFields.types";
import { IconTag } from "./ProductFormIcons";
import ProductCatalogFields from "./ProductCatalogFields";
import SupplierWalletField from "./SupplierWalletField";
import ProductPaymentMethodsField from "./ProductPaymentMethodsField";
import ProductSizesField from "./ProductSizesField";

interface Props {
  form: ProductDraft;
  setField: SetProductField;
  toggleId: ToggleProductId;
  isCinemaListing: boolean;
  isFashionListing: boolean;
  wasEventListing: boolean;
  storeAreas: StoreAreas;
  categories: MerchantCategory[];
  subCategories: MerchantSubCategory[];
}

export default function ProductFormEditFields({
  form,
  setField,
  toggleId,
  isCinemaListing,
  isFashionListing,
  wasEventListing,
  storeAreas,
  categories,
  subCategories,
}: Props) {
  return (
    <>
      <div className="formSection">
        <div className="formSection__header">
          <span className="formSection__icon">
            <IconTag />
          </span>
          <span>
            <span className="formSection__title">Update product</span>
            <span className="formSection__caption">
              You can change the price, quantity, photos, description,
              categories, and accepted payment methods.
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
          <ProductPaymentMethodsField form={form} toggleId={toggleId} />
          {isFashionListing && (
            <ProductSizesField sizes={form.sizes} setField={setField} />
          )}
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
                      (area.slug === "events") !== wasEventListing ||
                      (area.slug === "cinema") !== isCinemaListing
                    }
                  >
                    {area.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          {form.isConsignment && (
            <SupplierWalletField
              value={form.supplierWallet}
              setField={setField}
              hint="The supplier's Solana wallet; their share of each sale is paid to it."
            />
          )}
        </div>
      </div>
      <ProductCatalogFields
        form={form}
        categories={categories}
        subCategories={subCategories}
        storeAreas={storeAreas}
        setField={setField}
        toggleId={toggleId}
        showAreaPicker={false}
      />
    </>
  );
}
