import type { ProductDraft } from "./useProductDraft";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import type { SetProductField } from "./ProductFormFields.types";

const EVENT_STAGES = [
  { value: "upcoming", label: "Upcoming" },
  { value: "early_bird", label: "Early bird" },
  { value: "advance", label: "Advance" },
  { value: "sold_out", label: "Sold out" },
];

export default function ProductEventListingFields({
  form,
  setField,
  isEventListing,
  isPublicStore,
}: {
  form: ProductDraft;
  setField: SetProductField;
  isEventListing: boolean | null;
  isPublicStore: boolean | null;
}) {
  const { t } = useTranslation();
  return isEventListing ? (
    <>
      <div className="item">
        <label htmlFor="eventDate">
          {t("merchant.productEventListingFields.eventEndDate")}{" "}
          <span className="required">*</span>
        </label>
        <input
          id="eventDate"
          type="date"
          value={form.eventDate}
          onChange={setField("eventDate")}
          required
        />
        <span className="fieldHint">
          {t("merchant.productEventListingFields.shownOnEachTicketAnd")}
        </span>
      </div>
      <div className="item">
        <label htmlFor="eventStage">
          {t("merchant.productEventListingFields.ticketStage")}
        </label>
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
          {t("merchant.productEventListingFields.shownOnTheListingSo")}
        </span>
      </div>
    </>
  ) : (
    <div className="item">
      <label htmlFor="type">
        {t("merchant.productEventListingFields.listingType")}
      </label>
      <select
        id="type"
        value={form.type}
        onChange={setField("type")}
        disabled={isPublicStore !== true}
      >
        <option value="normal">
          {t("merchant.productEventListingFields.normal")}
        </option>
        <option value="featured">
          {t("merchant.productEventListingFields.featured")}
        </option>
        <option value="trending">
          {t("merchant.productEventListingFields.trending")}
        </option>
      </select>
      {isPublicStore !== true && (
        <span className="fieldHint">
          {t(
            "merchant.productEventListingFields.privateStoresUseNormalListings",
          )}
        </span>
      )}
    </div>
  );
}
