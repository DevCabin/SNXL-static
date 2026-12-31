import Image from "next/image";
import Link from "next/link";
import type { Product } from "@/lib/types";
import { formatPrice } from "@/lib/pricing";

export default function ProductCard({ product }: { product: Product }) {
  // Get the image to display - prefer primaryImage, fallback to first gallery image
  let img = null;
  
  if (product.primaryImage) {
    img = product.primaryImage;
  } else if (product.gallery && product.gallery.length > 0) {
    img = product.gallery[0];
  }
  
  return (
    <li>
      <Link
        href={product.urlPath}
        className="group block h-full overflow-hidden rounded-lg border border-ink/15 bg-white transition-shadow hover:shadow-md"
        aria-label={product.previewOnly ? `${product.title}, design preview, from ${formatPrice(product.fromPrice)}` : `${product.title}, from ${formatPrice(product.fromPrice)}`}
      >
        <div className="relative aspect-[4/5] w-full overflow-hidden bg-white border-b border-ink/10">
          {img ? (
            <Image
              src={img.url}
              alt={img.alt}
              width={img.width}
              height={img.height}
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
              className="h-full w-full object-contain p-3 transition-transform duration-300 motion-safe:group-hover:scale-[1.03]"
              loading="lazy"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-xs uppercase text-ink/50">
              Image coming soon
            </div>
          )}
        </div>
        <h3 className="px-3 pt-4 text-sm font-bold leading-5 group-hover:underline">
          {product.title}
        </h3>
        <p className="px-3 pb-4 pt-2 font-mono text-xs font-bold text-ink/70">
          {product.previewOnly ? `Preview · From ${formatPrice(product.fromPrice)}` : `From ${formatPrice(product.fromPrice)}`}
        </p>
      </Link>
    </li>
  );
}
