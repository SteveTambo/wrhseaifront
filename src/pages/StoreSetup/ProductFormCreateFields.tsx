import ProductFlags from "./ProductFlags";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import ProductCatalogFields from "./ProductCatalogFields";
import { IconTag } from "./ProductFormIcons";
import ProductPaymentMethodsField from "./ProductPaymentMethodsField";
import ProductEventListingFields from "./ProductEventListingFields";
import ProductEventLinksFields from "./ProductEventLinksFields";
import ProductSizesField from "./ProductSizesField";
import ProductStockQuantityField from "./ProductStockQuantityField";
import ProductDiscountField from "./ProductDiscountField";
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
  isSneakerListing: boolean;
  isPublicStore: boolean | null;
  categories: MerchantCategory[];
  subCategories: MerchantSubCategory[];
  storeAreas: StoreAreas;
  setChecked: SetProductChecked;
}

function ProductCreateDetailsFields({
  form,
  setField,
  toggleId,
  isEventListing,
  categories,
  subCategories,
  storeAreas,
  setChecked,
}: Props) {
  return (
    <>
      <ProductEventLinksFields
        form={form}
        setField={setField}
        enabled={Boolean(isEventListing)}
      />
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

export default function ProductFormCreateFields(props: Props) {
  const { t } = useTranslation();
  const {
    form,
    setField,
    toggleId,
    storeLookupFailed,
    isEventListing,
    isCinemaListing,
    isFashionListing,
    isSneakerListing,
    isPublicStore,
  } = props;

  return (
    <>
      <div className="formSection">
        <div className="formSection__header">
          <span className="formSection__icon">
            <IconTag />
          </span>
          <span>
            <span className="formSection__title">
              {t("merchant.productFormCreateFields.productBasics")}
            </span>
            <span className="formSection__caption">
              {t("merchant.productFormCreateFields.whatShoppersSeeFirst")}
            </span>
          </span>
        </div>
        <div className="formSection__grid">
          <div className="item">
            <label htmlFor="title">
              {t("merchant.productFormCreateFields.title")}{" "}
              <span className="required">*</span>
            </label>
            <input
              id="title"
              type="text"
              placeholder={t(
                "merchant.productFormCreateFields.eGOversizedLogoHoodie",
              )}
              value={form.title}
              onChange={setField("title")}
              required
            />
          </div>
          <div className="item">
            <label htmlFor="price">
              {t("merchant.productFormCreateFields.priceUsdc")}{" "}
              <span className="required">*</span>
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
          <ProductDiscountField
            value={form.discountPercent}
            setField={setField}
            label={t("merchant.productFormCreateFields.discountPercent")}
            percentOff={t("merchant.productFormCreateFields.percentOff", {
              percent: Number(form.discountPercent),
            })}
          />
          <ProductStockQuantityField
            label={
              isCinemaListing
                ? t(
                    "merchant.productFormCreateFields.availablePlacesManagedAutomatically",
                  )
                : isSneakerListing
                  ? t("merchant.productSizesField.totalShoeStock")
                  : isFashionListing
                    ? t("merchant.productSizesField.totalFashionStock")
                    : t("merchant.productFormCreateFields.quantityInStock")
            }
            quantity={form.quantity}
            disabled={isCinemaListing}
            readOnly={
              isSneakerListing ||
              (isFashionListing &&
                (form.sizes.length > 0 || form.sizeInventory !== null))
            }
            setField={setField}
          />
          <div className="item">
            <label htmlFor="vendor">
              {t("merchant.productFormCreateFields.vendorBrand")}
            </label>
            <input
              id="vendor"
              type="text"
              value={form.vendor}
              onChange={setField("vendor")}
            />
          </div>
          <ProductPaymentMethodsField form={form} toggleId={toggleId} />
          {isFashionListing && (
            <ProductSizesField
              sizes={form.sizes}
              setField={setField}
              kind="fashion"
              sizeInventory={form.sizeInventory}
            />
          )}
          {isSneakerListing && (
            <ProductSizesField
              sizes={form.sizes}
              setField={setField}
              kind="sneakers"
              sizeInventory={form.sizeInventory}
              legacyInventoryQuantity={form.legacySizeInventoryQuantity}
            />
          )}
          {storeLookupFailed && (
            <div className="item">
              <p className="productFormWarning">
                {t("merchant.productFormCreateFields.couldnTLoadYourStore")}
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
      <ProductCreateDetailsFields {...props} />
    </>
  );
}
