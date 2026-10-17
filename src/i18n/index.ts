import i18n from "i18next";
import {
  initReactI18next,
  useTranslation as useReactTranslation,
} from "react-i18next";
import en from "./messages/en.json";

// Resources are bundled synchronously so SSR and the first browser render use
// the same language and produce identical markup during hydration.
if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    lng: "en",
    fallbackLng: "en",
    supportedLngs: ["en"],
    resources: { en: { translation: en } },
    interpolation: { escapeValue: false },
    initAsync: false,
    returnNull: false,
  });
}

export const useTranslation = useReactTranslation;
export default i18n;
