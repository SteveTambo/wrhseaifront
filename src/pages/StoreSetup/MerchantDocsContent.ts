import { merchantDocsOperations } from "./MerchantDocsOperationsContent";
import {
  merchantDocsAccount,
  merchantDocsAgents,
} from "./MerchantDocsAccountContent";

export const merchantDocs = () => [
  ...merchantDocsOperations(),
  ...merchantDocsAccount(),
  merchantDocsAgents(),
];
