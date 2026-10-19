import "i18next";
import type en from "./messages/en.json";
import type lazy from "./messages/en.lazy.json";

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: {
      translation: typeof en & typeof lazy;
    };
  }
}
