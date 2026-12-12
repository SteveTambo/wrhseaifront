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
      <Slider />
      <FeaturedProducts
        title={t("home.featuredProducts")}
        description={merchDescription}
        query={{ type: "featured" }}
        fallbackToGlobal
      />
      <IdleMount>
        <HomeBelowFold description={merchDescription} />
      </IdleMount>
    </div>
  );
};

export default Home;
