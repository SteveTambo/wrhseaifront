import { useEffect } from "react";
import { setAppLanguage, useTranslation, type AppLanguage } from "../../i18n";
import i18n from "../../i18n";

export default function LanguageSelector() {
  const { t } = useTranslation();

  useEffect(() => {
    const saved = localStorage.getItem("wrhse-language");
    if (saved === "pt-BR") void setAppLanguage("pt-BR", false);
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
