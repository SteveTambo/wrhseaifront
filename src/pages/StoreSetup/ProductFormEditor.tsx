import { IconSparkle, IconInfo, IconArrowRight } from "./ProductFormIcons";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { config } from "../../config";
import UnsavedChangesGuard from "../../components/UnsavedChangesGuard/UnsavedChangesGuard";
import Dialog from "@mui/material/Dialog";
import CircularProgress from "@mui/material/CircularProgress";
import CinemaScreeningFields from "./CinemaScreeningFields";
import CinemaCancellationPanel from "./CinemaCancellationPanel";
import ProductFormFields from "./ProductFormFields";
import ProductFormMediaPanel from "./ProductFormMediaPanel";

const UPLOAD_PRESET = config.cloudinaryUploadPreset;

interface ProductFormEditorProps {
  isSubmitting: boolean;
  dirty: boolean;
  leavingRef: MutableRefObject<boolean>;
  isEditMode: boolean;
  id?: string;
  isCinemaListing: boolean;
  isFashionListing: boolean;
  isSneakerListing: boolean;
  form: ProductDraft;
  cinemaForm: CinemaForm;
  setCinemaForm: (value: CinemaForm) => void;
  handleSubmit: (event: FormEvent<HTMLFormElement>) => void;
  storeLookupFailed: boolean;
  isEventListing: boolean | null;
  wasEventListing: boolean;
  isPublicStore: boolean | null;
  categories: MerchantCategory[];
  subCategories: MerchantSubCategory[];
  storeAreas: NonNullable<StoreProfile["areas"]>;
  setField: (
    field: keyof ProductDraft,
  ) => (event: { target: { value: unknown } }) => void;
  toggleId: (
    field: "categoryIds" | "subCategoryIds" | "acceptedPaymentMethods",
  ) => (event: { target: { value: string; checked: boolean } }) => void;
  setChecked: (
    field: keyof ProductDraft,
  ) => (event: { target: { checked: boolean } }) => void;
  isUploadingImage: boolean;
  error: string;
  images: string[];
  setImages: Dispatch<SetStateAction<string[]>>;
  setIsUploadingImage: (uploading: boolean) => void;
}

export default function ProductFormEditor({
  props,
}: {
  props: ProductFormEditorProps;
}) {
  const { t } = useTranslation();
  const {
    isSubmitting,
    dirty,
    leavingRef,
    isEditMode,
    id,
    isCinemaListing,
    isFashionListing,
    isSneakerListing,
    form,
    cinemaForm,
    setCinemaForm,
    handleSubmit,
    storeLookupFailed,
    isEventListing,
    wasEventListing,
    isPublicStore,
    categories,
    subCategories,
    storeAreas,
    setField,
    toggleId,
    setChecked,
    isUploadingImage,
    error,
    images,
    setImages,
    setIsUploadingImage,
  } = props;
  return (
    <div className={`productFormPage ${isSubmitting ? "isSubmitting" : ""}`}>
      <UnsavedChangesGuard dirty={dirty} bypassRef={leavingRef} />
      <div className="formContainer">
        <div className="formHeader">
          <span className="formHeader__badge">
            <IconSparkle />
            {isEditMode
              ? t("merchant.productFormEditor.editProduct")
              : t("merchant.productFormEditor.newProduct")}
          </span>
          <h1>
            {isEditMode
              ? t("merchant.productFormEditor.editProduct2")
              : t("merchant.productFormEditor.addProduct")}
          </h1>
          <p className="formHeader__subtitle">
            {isEditMode
              ? t("merchant.productFormEditor.updateTheDetailsBelowChanges")
              : t("merchant.productFormEditor.addWhatShoppersNeedTo")}
          </p>
        </div>

        {!UPLOAD_PRESET && (
          <span className="warning">
            {t("merchant.productFormEditor.imageUploadIsnTConfigured")}
          </span>
        )}

        <div className="productEditNotice" role="note">
          <IconInfo />
          <span>
            {t("merchant.productFormEditor.afterPublishingPriceQuantityPhotos")}
          </span>
        </div>

        <div className="wrapper">
          {isCinemaListing && isEditMode && (
            <CinemaCancellationPanel productId={String(id)} />
          )}
          <form onSubmit={handleSubmit} noValidate>
            {isCinemaListing && (
              <CinemaScreeningFields
                value={cinemaForm}
                onChange={setCinemaForm}
                readOnly={isEditMode}
              />
            )}
            <ProductFormFields
              isEditMode={isEditMode}
              form={form}
              setField={setField}
              toggleId={toggleId}
              storeLookupFailed={storeLookupFailed}
              isEventListing={isEventListing}
              isCinemaListing={isCinemaListing}
              isFashionListing={isFashionListing}
              isSneakerListing={isSneakerListing}
              wasEventListing={wasEventListing}
              isPublicStore={isPublicStore}
              categories={categories}
              subCategories={subCategories}
              storeAreas={storeAreas}
              setChecked={setChecked}
            />

            <button
              className="sendButton"
              type="submit"
              disabled={
                isSubmitting ||
                isEventListing === null ||
                (!isEditMode && storeLookupFailed) ||
                isUploadingImage
              }
            >
              <span>
                {isSubmitting
                  ? isEditMode
                    ? "Saving..."
                    : "Adding..."
                  : isEditMode
                    ? t("merchant.productFormEditor.saveChanges")
                    : t("merchant.productFormEditor.addProduct")}
              </span>
              {!isSubmitting && <IconArrowRight />}
            </button>
            {error && <span className="error">{error}</span>}
          </form>
        </div>
      </div>

      <Dialog
        open={isSubmitting}
        PaperProps={{ className: "productSubmitDialog" }}
        aria-labelledby="product-submit-dialog-title"
      >
        <CircularProgress
          size={36}
          thickness={4}
          sx={{ color: "var(--color-ink)" }}
        />
        <p id="product-submit-dialog-title">
          {isEditMode
            ? t("merchant.productFormEditor.savingProduct")
            : t("merchant.productFormEditor.addingProduct")}
        </p>
        <span>{t("merchant.productFormEditor.donTCloseThisTab")}</span>
      </Dialog>

      <ProductFormMediaPanel
        images={images}
        setImages={setImages}
        setIsUploadingImage={setIsUploadingImage}
      />
    </div>
  );
}
import type {
  Dispatch,
  FormEvent,
  MutableRefObject,
  SetStateAction,
} from "react";
import type { ProductDraft } from "./useProductDraft";
import type { CinemaForm } from "../../lib/cinema";
import type {
  MerchantCategory,
  MerchantSubCategory,
} from "../../api/storeCatalogSchemas";
import type { StoreProfile } from "../../api/storeProfileApi";
