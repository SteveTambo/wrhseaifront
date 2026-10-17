import { MERCHANT_DOCS_OPERATIONS } from "./MerchantDocsOperationsContent";
import {
  MERCHANT_DOCS_ACCOUNT,
  MERCHANT_DOCS_AGENTS,
} from "./MerchantDocsAccountContent";

export const MERCHANT_DOCS = [
  ...MERCHANT_DOCS_OPERATIONS,
  ...MERCHANT_DOCS_ACCOUNT,
  MERCHANT_DOCS_AGENTS,
];
