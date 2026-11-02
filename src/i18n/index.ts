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
    supportedLngs: ["en", "pt-BR", "sw", "fr", "de"],
    resources: { en: { translation: en } },
    interpolation: { escapeValue: false },
    initAsync: false,
    returnNull: false,
  });
}

export const useTranslation = useReactTranslation;

export type AppLanguage = "en" | "pt-BR" | "sw" | "fr" | "de";

const loadPortuguese = () =>
  Promise.all([
    import("./messages/pt-BR.json"),
    import("./messages/pt-BR.lazy.json"),
  ]);

const loadSwahili = () =>
  Promise.all([
    import("./messages/sw.json"),
    import("./messages/sw.lazy.json"),
  ]);

const loadFrench = () =>
  Promise.all([
    import("./messages/fr.json"),
    import("./messages/fr.lazy.json"),
  ]);

const loadGerman = () =>
  Promise.all([
    import("./messages/de.json"),
    import("./messages/de.lazy.json"),
  ]);

type TranslatedLanguage = Exclude<AppLanguage, "en">;

const loaders: Record<TranslatedLanguage, typeof loadPortuguese> = {
  "pt-BR": loadPortuguese,
  sw: loadSwahili,
  fr: loadFrench,
  de: loadGerman,
};

/** The language saved by the selector, if it is not the default English. */
export function savedLanguage(): TranslatedLanguage | null {
  const saved = localStore.get(LANGUAGE_KEY);
  return saved === "pt-BR" || saved === "sw" || saved === "fr" || saved === "de"
    ? saved
    : null;
}

/**
 * Starts downloading the saved language's messages without applying them.
 * Applying before hydration would not match the English server markup, so the
 * selector switches after hydration; this makes that switch near-instant.
 */
export function preloadSavedLanguage(): void {
  const saved = savedLanguage();
  if (saved) void loaders[saved]().catch(() => {});
}

// Only the newest request may apply: picking EN while a saved language is
// still downloading must not be overridden when that download finishes.
let latestRequest = 0;

export async function setAppLanguage(
  language: AppLanguage,
  persist = true,
): Promise<void> {
  const request = ++latestRequest;
  if (language !== "en" && !i18n.hasResourceBundle(language, "translation")) {
    const [messages, lazyMessages] = await loaders[language]();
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
  if (request !== latestRequest) return;

  await i18n.changeLanguage(language);
  if (typeof document !== "undefined") document.documentElement.lang = language;
  if (persist) localStore.set(LANGUAGE_KEY, language);
}

export default i18n;
