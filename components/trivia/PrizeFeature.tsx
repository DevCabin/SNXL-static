import Image from "next/image";
import Link from "next/link";
import type { Product } from "@/lib/types";

export default function PrizeFeature({ product }: { product: Product }) {
  const image = product.primaryImage || product.gallery[0];
  return (
    <section className="grid gap-6 rounded-lg border border-ink/15 bg-white p-5 sm:p-8 md:grid-cols-2 md:items-center">
      <div className="relative flex min-h-[220px] items-center justify-center overflow-hidden rounded bg-cream">
        {image && <Image src={image.url} width={image.width} height={image.height} alt={image.alt || product.title} sizes="(min-width: 768px) 40vw, 90vw" className="max-h-80 w-full object-contain p-4" />}
        <span className="absolute left-3 top-3 bg-space px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-wider text-lime">Featured design</span>
      </div>
      <div>
        <p className="eyebrow text-deepred">The prize concept</p>
        <h2 className="mt-2 font-display text-3xl uppercase leading-tight">Nerd glory.<br/>Real shirts.</h2>
        <p className="mt-4 text-lg leading-relaxed text-ink/80">The plan: a free ShirtNerdXL tee for the weekly winner, plus coupons for runners-up. This is a preview, not a live contest.</p>
        <p className="mt-3 text-sm text-ink/70">Explore a sample of what could be on the prize shelf. Actual prize selection and availability will be confirmed before launch.</p>
        <Link href={product.urlPath} className="mt-5 inline-block font-mono text-sm font-bold underline decoration-2 underline-offset-4 hover:text-deepred">See {product.title} →</Link>
      </div>
    </section>
  );
}
