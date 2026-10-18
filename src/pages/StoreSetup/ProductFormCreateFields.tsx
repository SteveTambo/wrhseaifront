import ProductFlags from "./ProductFlags";
import ProductCatalogFields from "./ProductCatalogFields";
import { IconTag } from "./ProductFormIcons";
import ProductPaymentMethodsField from "./ProductPaymentMethodsField";
import ProductEventListingFields from "./ProductEventListingFields";
import ProductSizesField from "./ProductSizesField";
import type { ProductDraft } from "./useProductDraft";
import type {
  MerchantCategory,
  MerchantSubCategory,
} from "../../api/storeCatalogSchemas";
import type {
  SetProductChecked,
  SetProductField,
  StoreAreas,
  ToggleProductId,
} from "./ProductFormFields.types";

interface Props {
  form: ProductDraft;
  setField: SetProductField;
  toggleId: ToggleProductId;
  storeLookupFailed: boolean;
  isEventListing: boolean | null;
  isCinemaListing: boolean;
  isFashionListing: boolean;
  isPublicStore: boolean | null;
  categories: MerchantCategory[];
  subCategories: MerchantSubCategory[];
  storeAreas: StoreAreas;
  setChecked: SetProductChecked;
}

export default function ProductFormCreateFields(props: Props) {
  const {
    form,
    setField,
    toggleId,
    storeLookupFailed,
    isEventListing,
    isCinemaListing,
    isFashionListing,
    isPublicStore,
    categories,
    subCategories,
    storeAreas,
    setChecked,
  } = props;

  return (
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
          <ProductPaymentMethodsField form={form} toggleId={toggleId} />
          {isFashionListing && (
            <ProductSizesField sizes={form.sizes} setField={setField} />
          )}
          {storeLookupFailed && (
            <div className="item">
              <p className="productFormWarning">
                Couldn&apos;t load your store profile, so ticket settings
                aren&apos;t available. If this is an events store, reload before
                saving, or the listing will sell without issuing tickets.
              </p>
            </div>
          )}
          <ProductEventListingFields
            form={form}
            setField={setField}
            isEventListing={isEventListing}
            isPublicStore={isPublicStore}
          />
        </div>
      </div>
      <ProductCatalogFields
        form={form}
        categories={categories}
        subCategories={subCategories}
        storeAreas={storeAreas}
        setField={setField}
        toggleId={toggleId}
      />
      <ProductFlags form={form} setChecked={setChecked} setField={setField} />
    </>
  );
}
