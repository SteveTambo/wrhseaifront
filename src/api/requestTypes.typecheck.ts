import type {
  ProductCreateInput,
  ProductUpdateInput,
  OrderCreateInput,
} from "./requestTypes";

// Compile-only regression checks: request contracts must reject these mistakes.
const product: ProductCreateInput = {
  title: "Ticket",
  price: "10",
  eventStage: "advance",
};
const update: ProductUpdateInput = { price: 12, img: null };
// @ts-expect-error Creating a product requires a title.
const missingTitle: ProductCreateInput = { price: 10 };
// @ts-expect-error Live edits cannot change ticket dates.
const eventEdit: ProductUpdateInput = { price: 12, eventDate: "2030-01-01" };
// @ts-expect-error Donation requests require the destination store.
const donation: OrderCreateInput = {
  type: "donation",
  amountUsdc: 10,
  externalOrderId: "payment",
};
void [product, update, missingTitle, eventEdit, donation];
