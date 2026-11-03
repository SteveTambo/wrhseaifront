import "./Home.scss";
import FeaturedProducts from "../../components/FeaturedProducts/FeaturedProducts";
import Slider from "../../components/Slider/Slider";
import IdleMount from "../../components/IdleMount/IdleMount";
import { useTranslation } from "../../i18n";
import { lazy } from "react";
import useDocumentMeta from "../../hooks/useDocumentMeta";

const HomeBelowFold = lazy(() => import("./HomeBelowFold"));

const Home = () => {
  const { t } = useTranslation();
  const merchDescription = t("home.merchDescription");
  useDocumentMeta({
    title: t("home.seoTitle"),
    description: t("home.seoDescription"),
    path: "/",
  });
  return (
    <div className="home">
      {/* The page's one h1; the cover slider has no text of its own. */}
      <h1 className="srOnly">{t("home.accessibilityHeadline")}</h1>
      <Slider />
      <FeaturedProducts
        title={t("home.featuredProducts")}
        description={merchDescription}
        query={{ type: "featured" }}
      />
      <IdleMount>
        <HomeBelowFold description={merchDescription} />
      </IdleMount>
    </div>
  );
};

export default Home;
