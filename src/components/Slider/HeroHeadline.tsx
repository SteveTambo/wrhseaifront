import { useTranslation } from "../../i18n";

const COPY_KEYS = [
  {
    eyebrow: "home.heroEyebrow",
    headline: "home.accessibilityHeadline",
    description: "home.heroDescription",
  },
  {
    eyebrow: "home.heroSlide2Eyebrow",
    headline: "home.heroSlide2Headline",
    description: "home.heroSlide2Description",
  },
  {
    eyebrow: "home.heroSlide3Eyebrow",
    headline: "home.heroSlide3Headline",
    description: "home.heroSlide3Description",
  },
  {
    eyebrow: "home.heroSlide4Eyebrow",
    headline: "home.heroSlide4Headline",
    description: "home.heroSlide4Description",
  },
  {
    eyebrow: "home.heroSlide5Eyebrow",
    headline: "home.heroSlide5Headline",
    description: "home.heroSlide5Description",
  },
] as const;

export default function HeroHeadline({
  slideIndex = 0,
}: {
  slideIndex?: number;
}) {
  const { t } = useTranslation();
  const copy = COPY_KEYS.at(slideIndex) ?? COPY_KEYS[0];
  return (
    <div className="slider__headline" aria-live="polite">
      <span>{t(copy.eyebrow)}</span>
      <h1>{t(copy.headline)}</h1>
      <p>{t(copy.description)}</p>
    </div>
  );
}
