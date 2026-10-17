import { cloudinarySrcSet, cloudinaryUrl } from "../../lib/cloudinaryImage";

/** @param {{ data?: Record<string, string | undefined>, selectedImg: string }} props */
const ProductHeroImage = ({ data, selectedImg }) => {
  const image = data?.[selectedImg] || data?.img || "";
  return (
    <img
      src={cloudinaryUrl(image, 1000)}
      srcSet={cloudinarySrcSet(image, [500, 800, 1200])}
      sizes="(max-width: 800px) calc(100vw - 32px), 45vw"
      alt={data?.title || ""}
      loading="eager"
      fetchPriority="high"
      decoding="async"
    />
  );
};

export default ProductHeroImage;
