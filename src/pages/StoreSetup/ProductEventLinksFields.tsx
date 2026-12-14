import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import type { ProductDraft } from "./useProductDraft";
import type { SetProductField } from "./ProductFormFields.types";
import { IconLink } from "./ProductFormIcons";

export default function ProductEventLinksFields({
  form,
  setField,
  enabled,
}: {
  form: ProductDraft;
  setField: SetProductField;
  enabled: boolean;
}) {
  const { t } = useTranslation();
  if (!enabled) return null;

  return (
    <div className="formSection productEventLinks">
      <div className="formSection__header">
        <span className="formSection__icon">
          <IconLink />
        </span>
        <span>
          <span className="formSection__title">
            {t("merchant.productEventLinksFields.links")}
          </span>
          <span className="formSection__caption">
            {t("merchant.productEventLinksFields.onlyTicketBuyersCanAccess")}
          </span>
        </span>
      </div>
      <div className="formSection__grid">
        <div className="item">
          <label htmlFor="locationLink" className="productEventLinks__label">
            <IconLink />
            {t("merchant.productEventLinksFields.locationLink")}
          </label>
          <input
            id="locationLink"
            type="url"
            inputMode="url"
            autoComplete="url"
            maxLength={500}
            pattern="https?://.+"
            placeholder="https://"
            value={form.locationLink}
            onChange={setField("locationLink")}
          />
          <span className="fieldHint">
            {t("merchant.productEventLinksFields.locationHint")}
          </span>
        </div>
        <div className="item">
          <label htmlFor="musicLink" className="productEventLinks__label">
            <IconLink />
            {t("merchant.productEventLinksFields.musicLink")}
          </label>
          <input
            id="musicLink"
            type="url"
            inputMode="url"
            autoComplete="url"
            maxLength={500}
            pattern="https?://.+"
            placeholder="https://"
            value={form.musicLink}
            onChange={setField("musicLink")}
          />
          <span className="fieldHint">
            {t("merchant.productEventLinksFields.musicHint")}
          </span>
        </div>
      </div>
    </div>
  );
}
