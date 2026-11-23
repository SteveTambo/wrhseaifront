import { useState } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";

export default function MerchantAgentCodeSnippet({
  label,
  code,
}: {
  label: string;
  code: string;
}) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="merchantDocsAgentCode">
      <div className="merchantDocsAgentCodeBar">
        <span>{label}</span>
        <button type="button" onClick={copyCode}>
          {copied
            ? t("merchant.merchantAgentDocsGuide.copied")
            : t("merchant.merchantAgentDocsGuide.copy")}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}
