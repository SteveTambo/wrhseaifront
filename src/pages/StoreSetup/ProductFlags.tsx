import { IconFlag } from "./ProductFormIcons";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import SupplierWalletField from "./SupplierWalletField";
import type {
  SetProductChecked,
  SetProductField,
} from "./ProductFormFields.types";
import type { ProductDraft } from "./useProductDraft";

interface ProductFlagsProps {
  form: ProductDraft;
  setChecked: SetProductChecked;
  setField: SetProductField;
}

export default function ProductFlags({
  form,
  setChecked,
  setField,
}: ProductFlagsProps) {
  const { t } = useTranslation();
  return (
    <div className="formSection">
      <div className="formSection__header">
        <span className="formSection__icon">
          <IconFlag />
        </span>
        <span>
          <span className="formSection__title">
            {t("merchant.productFlags.flagsConsignment")}
          </span>
          <span className="formSection__caption">
            {t("merchant.productFlags.extraListingDetails")}
          </span>
        </span>
      </div>
      <div className="formSection__grid">
        <div
          className="item checkboxGroup"
          role="group"
          aria-labelledby="productFlagsLabel"
        >
          <span className="groupLabel" id="productFlagsLabel">
            {t("merchant.productFlags.flags")}
          </span>
          <div className="checkboxList">
            <label className="checkboxItem">
              <input
                type="checkbox"
                checked={form.isNew}
                onChange={setChecked("isNew")}
              />
              {t("merchant.productFlags.markAsNew")}
            </label>
            <label className="checkboxItem">
              <input
                type="checkbox"
                checked={form.isConsignment}
                onChange={setChecked("isConsignment")}
              />
              {t("merchant.productFlags.consignmentItemSoldOnBehalf")}
            </label>
          </div>
        </div>

        {form.isConsignment && (
          <SupplierWalletField
            value={form.supplierWallet}
            setField={setField}
            hint={t("merchant.productFlags.mustBeDifferentFromYour")}
          />
        )}
      </div>
    </div>
  );
}
