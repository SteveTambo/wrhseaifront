import ProductFormCreateFields from "./ProductFormCreateFields";
import ProductFormEditFields from "./ProductFormEditFields";
import type { ProductFormFieldsProps } from "./ProductFormFields.types";

export default function ProductFormFields(props: ProductFormFieldsProps) {
  const {
    isEditMode,
    form,
    setField,
    toggleId,
    storeLookupFailed,
    isEventListing,
    isCinemaListing = false,
    isFashionListing = false,
    isSneakerListing = false,
    wasEventListing = false,
    isPublicStore,
    categories,
    subCategories,
    storeAreas,
    setChecked,
  } = props;

  if (isEditMode) {
    return (
      <ProductFormEditFields
        form={form}
        setField={setField}
        toggleId={toggleId}
        isCinemaListing={isCinemaListing}
        isFashionListing={isFashionListing}
        isSneakerListing={isSneakerListing}
        wasEventListing={wasEventListing}
        storeAreas={storeAreas}
        categories={categories}
        subCategories={subCategories}
      />
    );
  }

  return (
    <ProductFormCreateFields
      form={form}
      setField={setField}
      toggleId={toggleId}
      storeLookupFailed={storeLookupFailed}
      isEventListing={isEventListing}
      isCinemaListing={isCinemaListing}
      isFashionListing={isFashionListing}
      isSneakerListing={isSneakerListing}
      isPublicStore={isPublicStore}
      categories={categories}
      subCategories={subCategories}
      storeAreas={storeAreas}
      setChecked={setChecked}
    />
  );
}
