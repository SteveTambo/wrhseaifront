/** Request shapes mirror wrhseapi/lib/schemas.js; update types are narrower on purpose. */
export type Identifier = string | number;
export type NumericInput = string | number;
export type EventStage = "upcoming" | "early_bird" | "advance" | "sold_out";
export type ProductPaymentMethod = "HBX" | "USDC";

export interface ProductCreateInput {
  title: string;
  price: NumericInput;
  discountPercent?: NumericInput;
  description?: string | null;
  img?: string | null;
  img2?: string | null;
  quantity?: NumericInput | null;
  acceptedPaymentMethods?: ProductPaymentMethod[];
  isNew?: boolean | null;
  type?: "normal" | "featured" | "trending" | null;
  admissionKind?: "CINEMA" | null;
  cinemaScreening?: {
    movieTitle: string;
    auditorium: string;
    venueAddress: string;
    timezone: string;
    capacity: number;
    // Reserved seating: capacity is rows x seatsPerRow. Omitted for general admission.
    seating?: { rows: number; seatsPerRow: number };
    startsAt: string;
    endsAt: string;
    salesCloseAt: string;
    admissionOpensAt: string;
    admissionClosesAt: string;
  };
  eventStage?: EventStage | null;
  eventDate?: string | null;
  musicLink?: string | null;
  locationLink?: string | null;
  vendor?: string | null;
  supplierWallet?: string | null;
  isConsignment?: boolean | null;
  areaId?: Identifier | null;
  categories?: Identifier[];
  subCategories?: Identifier[];
  sizes?: string[];
  sizeInventory?: Record<string, number>;
  shoeSizeSystem?: "EU" | "UK" | "US" | "CM";
}
export type ProductUpdateInput = Pick<
  ProductCreateInput,
  | "price"
  | "discountPercent"
  | "quantity"
  | "img"
  | "img2"
  | "acceptedPaymentMethods"
  | "supplierWallet"
  | "areaId"
  | "description"
  | "musicLink"
  | "locationLink"
  | "categories"
  | "subCategories"
  | "sizes"
  | "sizeInventory"
  | "shoeSizeSystem"
> & { expectedQuantity?: NumericInput | null };
export interface ProductPinInput {
  isPinned: boolean;
}
export interface CategoryCreateInput {
  title: string;
  description?: string;
  img?: string;
  subCategories?: Identifier[];
  areaId?: Identifier | null;
}
export interface SubCategoryCreateInput {
  title: string;
  categories?: Identifier[];
}
export interface PageQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  archived?: boolean;
}
export interface OrderQuery extends PageQuery {
  teamTenantSlug?: string;
  status?: "PLACED" | "DELIVERED" | "OVERSOLD";
}
export interface TicketQuery extends PageQuery {
  teamTenantSlug?: string;
  status?: "VALID" | "REDEEMED";
  productId?: Identifier;
  eventStage?: EventStage | "";
  admittedBy?: string;
}
interface OrderBase {
  checkoutToken: string;
  externalOrderId: string;
  customer?: {
    name?: string;
    email?: string;
    phone?: string;
    address?: string;
    city?: string;
    province?: string;
    country?: string;
  };
  paymentMethod?: "HBX" | "USDC" | "USDT";
  hbxRate?: NumericInput;
  walletAddress?: string;
  txSignature?: string;
}
export type OrderCreateInput = OrderBase &
  (
    | {
        type?: "purchase";
        productIds: Identifier[];
        items: {
          productId: Identifier;
          title?: string;
          size?: string;
          quantity: NumericInput;
          unitPriceUsdc?: NumericInput;
        }[];
        totalAmount?: NumericInput;
      }
    | { type: "donation"; storeId: Identifier; amountUsdc: NumericInput }
  );
