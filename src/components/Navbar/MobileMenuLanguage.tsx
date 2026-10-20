import { useTranslation } from "../../i18n";
import LanguageSelector from "./LanguageSelector";

export default function MobileMenuLanguage() {
  const { t } = useTranslation();

  return (
    <div className="mobileMenuGroup mobileMenuLanguage">
      <span className="mobileMenuLabel">{t("language.label")}</span>
      <LanguageSelector />
    </div>
  );
}
