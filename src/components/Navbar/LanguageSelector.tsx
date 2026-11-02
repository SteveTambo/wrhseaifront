import { useEffect } from "react";
import {
  savedLanguage,
  setAppLanguage,
  useTranslation,
  type AppLanguage,
} from "../../i18n";
import i18n from "../../i18n";

export default function LanguageSelector() {
  const { t } = useTranslation();

  useEffect(() => {
    // After hydration on purpose: the server markup is English. Read through
    // safeStorage, since blocked storage must not crash the navbar.
    const saved = savedLanguage();
    if (saved) setAppLanguage(saved, false).catch(() => {});
  }, []);

  const language: AppLanguage =
    i18n.resolvedLanguage === "pt-BR" ||
    i18n.resolvedLanguage === "sw" ||
    i18n.resolvedLanguage === "fr" ||
    i18n.resolvedLanguage === "de"
      ? i18n.resolvedLanguage
      : "en";

  return (
    <label className="languageSelector">
      <select
        aria-label={t("language.label")}
        value={language}
        onChange={(event) =>
          // A failed download (offline, stale deploy) keeps the current language.
          setAppLanguage(event.currentTarget.value as AppLanguage).catch(
            () => {},
          )
        }
      >
        <option value="en">EN</option>
        <option value="pt-BR">PT-BR</option>
        <option value="sw">SW</option>
        <option value="fr">FR</option>
        <option value="de">DE</option>
      </select>
    </label>
  );
}
