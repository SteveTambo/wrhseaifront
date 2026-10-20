import i18n from "i18next";
import {
  initReactI18next,
  useTranslation as useReactTranslation,
} from "react-i18next";
import en from "./messages/en.json";
import { localStore } from "../lib/safeStorage";

const LANGUAGE_KEY = "wrhse-language";

// Resources are bundled synchronously so SSR and the first browser render use
// the same language and produce identical markup during hydration.
if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    lng: "en",
    fallbackLng: "en",
    supportedLngs: ["en", "pt-BR"],
    resources: { en: { translation: en } },
    interpolation: { escapeValue: false },
    initAsync: false,
    returnNull: false,
  });
}

export const useTranslation = useReactTranslation;

export type AppLanguage = "en" | "pt-BR";

const loadPortuguese = () =>
  Promise.all([
    import("./messages/pt-BR.json"),
    import("./messages/pt-BR.lazy.json"),
  ]);

/** The language saved by the selector, if it is not the default English. */
export function savedLanguage(): AppLanguage | null {
  return localStore.get(LANGUAGE_KEY) === "pt-BR" ? "pt-BR" : null;
}

/**
 * Starts downloading the saved language's messages without applying them.
 * Applying before hydration would not match the English server markup, so the
 * selector switches after hydration; this makes that switch near-instant.
 */
export function preloadSavedLanguage(): void {
  if (savedLanguage() === "pt-BR") void loadPortuguese().catch(() => {});
}

export async function setAppLanguage(
  language: AppLanguage,
  persist = true,
): Promise<void> {
  if (
    language === "pt-BR" &&
    !i18n.hasResourceBundle(language, "translation")
  ) {
    const [messages, lazyMessages] = await loadPortuguese();
    i18n.addResourceBundle(
      language,
      "translation",
      messages.default,
      true,
      true,
    );
    i18n.addResourceBundle(
      language,
      "translation",
      lazyMessages.default,
      true,
      true,
    );
  }

  await i18n.changeLanguage(language);
  if (typeof document !== "undefined") document.documentElement.lang = language;
  if (persist) localStore.set(LANGUAGE_KEY, language);
}

export default i18n;
