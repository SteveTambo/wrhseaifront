import { useTranslation } from "../../i18n";
import { isSafeAdLink, isSafeStorefrontPath } from "../../lib/adLink";

interface Props {
  slide?: {
    link?: string | null;
    storePath?: string | null;
    storeSlug?: string;
  };
}

export default function AdvertisingLearnMoreLink({ slide }: Props) {
  const { t } = useTranslation();
  const externalLink =
    slide?.link && isSafeAdLink(slide.link) ? slide.link : null;
  const storePath =
    slide?.storePath && isSafeStorefrontPath(slide.storePath)
      ? slide.storePath
      : null;
  const href =
    externalLink ??
    storePath ??
    (slide?.storeSlug ? `/store/${encodeURIComponent(slide.storeSlug)}` : null);

  if (!slide || !href) return null;

  return (
    <a
      className="slider__learnMore"
      href={href}
      target={externalLink ? "_blank" : undefined}
      rel={externalLink ? "noopener noreferrer" : undefined}
    >
      {t("slider.learnMore")}
    </a>
  );
}
