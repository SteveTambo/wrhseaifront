import type { ProductDraft } from "./useProductDraft";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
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
import ProductStockQuantityField from "./ProductStockQuantityField";
import ProductDiscountField from "./ProductDiscountField";
import ProductEventLinksFields from "./ProductEventLinksFields";

interface Props {
  form: ProductDraft;
  setField: SetProductField;
  toggleId: ToggleProductId;
  isCinemaListing: boolean;
  isFashionListing: boolean;
  isSneakerListing: boolean;
  wasEventListing: boolean;
  storeAreas: StoreAreas;
  categories: MerchantCategory[];
  subCategories: MerchantSubCategory[];
}

function SneakerSizesField({
  form,
  setField,
}: Pick<Props, "form" | "setField">) {
  return (
    <ProductSizesField
      sizes={form.sizes}
      setField={setField}
      kind="sneakers"
      sizeInventory={form.sizeInventory}
      legacyInventoryQuantity={form.legacySizeInventoryQuantity}
    />
  );
}

function ProductAreaField({
  form,
  setField,
  storeAreas,
  wasEventListing,
  isCinemaListing,
}: Pick<
  Props,
  "form" | "setField" | "storeAreas" | "wasEventListing" | "isCinemaListing"
>) {
  const { t } = useTranslation();
  if (form.categoryIds.length !== 0 || storeAreas.length <= 1) return null;

  return (
    <div className="item">
      <label htmlFor="productAreaId">
        {t("merchant.productFormEditFields.storeArea")}{" "}
        <span className="required">*</span>
      </label>
      <select
        id="productAreaId"
        value={form.areaId}
        onChange={setField("areaId")}
        required
      >
        <option value="">
          {t("merchant.productFormEditFields.chooseAnArea")}
        </option>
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
  );
}

export default function ProductFormEditFields({
  form,
  setField,
  toggleId,
  isCinemaListing,
  isFashionListing,
  isSneakerListing,
  wasEventListing,
  storeAreas,
  categories,
  subCategories,
}: Props) {
  const { t } = useTranslation();
  return (
    <>
      <div className="formSection">
        <div className="formSection__header">
          <span className="formSection__icon">
            <IconTag />
          </span>
          <span>
            <span className="formSection__title">
              {t("merchant.productFormEditFields.updateProduct")}
            </span>
            <span className="formSection__caption">
              {t("merchant.productFormEditFields.youCanChangeThePrice")}
            </span>
          </span>
        </div>
        <div className="formSection__grid">
          <div className="item">
            <label htmlFor="title">
              {t("merchant.productFormEditFields.title")}{" "}
              <span className="required">*</span>
            </label>
            <input
              id="title"
              type="text"
              placeholder={t(
                "merchant.productFormEditFields.eGOversizedLogoHoodie",
              )}
              value={form.title}
              readOnly
              required
            />
          </div>
          <div className="item">
            <label htmlFor="price">
              {t("merchant.productFormEditFields.priceUsdc")}{" "}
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
            label={t("merchant.productFormEditFields.discountPercent")}
            percentOff={t("merchant.productFormEditFields.percentOff", {
              percent: Number(form.discountPercent),
            })}
          />
          <ProductStockQuantityField
            label={
              isCinemaListing
                ? t(
                    "merchant.productFormEditFields.availablePlacesManagedAutomatically",
                  )
                : isSneakerListing
                  ? t("merchant.productSizesField.totalShoeStock")
                  : isFashionListing
                    ? t("merchant.productSizesField.totalFashionStock")
                    : t("merchant.productFormEditFields.quantityInStock")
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
            <SneakerSizesField form={form} setField={setField} />
          )}
          <ProductAreaField
            form={form}
            setField={setField}
            storeAreas={storeAreas}
            wasEventListing={wasEventListing}
            isCinemaListing={isCinemaListing}
          />
          {form.isConsignment && (
            <SupplierWalletField
              value={form.supplierWallet}
              setField={setField}
              hint={t(
                "merchant.productFormEditFields.theSupplierSSolanaWallet",
              )}
            />
          )}
        </div>
      </div>
      <ProductEventLinksFields
        form={form}
        setField={setField}
        enabled={wasEventListing}
      />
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
