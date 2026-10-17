import type { ProductDraft } from "./useProductDraft";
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
  return isEventListing ? (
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
          Shown on each ticket and used to protect post-event admission records.
          Check it carefully: it can&apos;t be changed after publishing.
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
          Shown on the listing so buyers can see where the sale has got to.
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
        <span className="fieldHint">Private stores use Normal listings.</span>
      )}
    </div>
  );
}
