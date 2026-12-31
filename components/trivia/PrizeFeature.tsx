import Image from "next/image";
import Link from "next/link";
import type { Product } from "@/lib/types";

export default function PrizeFeature({ product, official }: { product: Product; official: boolean }) {
  const image = product.primaryImage || product.gallery[0];
  return (
    <section className="grid gap-6 rounded-lg border border-ink/15 bg-white p-5 sm:p-8 md:grid-cols-2 md:items-center">
      <div className="relative flex min-h-[220px] items-center justify-center overflow-hidden rounded bg-cream">
        {image && <Image src={image.url} width={image.width} height={image.height} alt={image.alt || product.title} sizes="(min-width: 768px) 40vw, 90vw" className="max-h-80 w-full object-contain p-4" />}
        <span className="absolute left-3 top-3 bg-space px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-wider text-lime">{official ? "Official round prize" : "Featured design"}</span>
      </div>
      <div>
        <p className="eyebrow text-deepred">{official ? "This round’s grand prize" : "From the nerd shop"}</p>
        <h2 className="mt-2 font-display text-3xl uppercase leading-tight">Nerd glory.<br/>Real shirts.</h2>
        <p className="mt-4 text-lg leading-relaxed text-ink/80">{official ? "One eligible winner receives this shirt, including standard shipping. The next three eligible finishers receive $5 shirt coupons." : "Explore a featured ShirtNerdXL design. An official prize will appear here when a contest is scheduled."}</p>
        <p className="mt-3 text-sm text-ink/70">{official ? "Approx. retail value $" + Math.max(product.fromPrice, ...Object.values(product.standardPrices)).toFixed(2) + " depending on size. See official rules for eligibility." : "No prizes for practice."}</p>
        {official && product.previewOnly ? <p className="mt-5 font-bold">{product.title} · Prize only, not yet available in the shop. Sizes {product.sizesKnown.join(", ")}.</p> : <Link href={product.urlPath} className="mt-5 inline-block font-mono text-sm font-bold underline decoration-2 underline-offset-4 hover:text-deepred">See {product.title} →</Link>}
      </div>
    </section>
  );
}
