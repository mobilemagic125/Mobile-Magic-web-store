import type { ImgHTMLAttributes } from "react";

/**
 * Serves the right file size to the right place.
 *
 * Every product image the shrink pass touched lives under /product-images/s1000/.
 * For those, three siblings exist: s400/ (JPEG 400 px), webp1000/ and webp400/
 * (WebP, the same widths). Anything still on its original path has no variants,
 * so it renders as a plain <img> exactly as before.
 *
 * The fallback <img> always carries a real src, so a browser that ignores
 * srcset, or cannot read WebP, still shows the product.
 */
const S1000 = "/product-images/s1000/";

interface ProductImageProps
  extends Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "srcSet" | "sizes"> {
  src: string;
  alt: string;
  /** Layout width hint for the browser. Defaults to a product card. */
  sizes?: string;
}

function variants(src: string) {
  if (!src) return null;
  const i = src.indexOf(S1000);
  if (i === -1) return null;
  const base = src.slice(0, i) + "/product-images/";
  const rest = src.slice(i + S1000.length);
  if (!rest) return null;
  return {
    large: src,
    small: `${base}s400/${rest}`,
    webpLarge: `${base}webp1000/${rest}.webp`,
    webpSmall: `${base}webp400/${rest}.webp`,
  };
}

const ProductImage = ({
  src,
  alt,
  sizes = "(max-width: 400px) 50vw, 400px",
  ...rest
}: ProductImageProps) => {
  const v = variants(src);
  if (!v) return <img src={src} alt={alt} {...rest} />;
  return (
    <picture className="contents">
      <source
        type="image/webp"
        srcSet={`${v.webpSmall} 400w, ${v.webpLarge} 1000w`}
        sizes={sizes}
      />
      <img
        src={v.large}
        srcSet={`${v.small} 400w, ${v.large} 1000w`}
        sizes={sizes}
        alt={alt}
        {...rest}
      />
    </picture>
  );
};

export default ProductImage;
