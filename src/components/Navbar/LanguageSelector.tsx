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
    i18n.resolvedLanguage === "pt-BR" ? "pt-BR" : "en";

  return (
    <label className="languageSelector">
      <select
        aria-label={t("language.label")}
        value={language}
        onChange={(event) =>
          void setAppLanguage(event.currentTarget.value as AppLanguage)
        }
      >
        <option value="en">EN</option>
        <option value="pt-BR">PT-BR</option>
      </select>
    </label>
  );
}
