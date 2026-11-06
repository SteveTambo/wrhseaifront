import { cloudinarySrcSet, cloudinaryUrl } from "../../lib/cloudinaryImage";

const ProductHeroImage = ({
  data,
  selectedImg,
}: {
  data?: Record<string, string | undefined>;
  selectedImg: string;
}) => {
  const image = data?.[selectedImg] || data?.img || "";
  return (
    <div className="productHeroFrame">
      <img
        src={cloudinaryUrl(image, 1000)}
        srcSet={cloudinarySrcSet(image, [500, 800, 1200])}
        sizes="(max-width: 800px) calc(100vw - 32px), 45vw"
        alt={data?.title || ""}
        loading="eager"
        fetchPriority="high"
        decoding="async"
        width={800}
        height={948}
      />
    </div>
  );
};

export default ProductHeroImage;
