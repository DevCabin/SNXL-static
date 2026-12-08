"use client";

import { useMemo, useState } from "react";
import type { Product } from "@/lib/types";
import { SUPPORTED_SIZES, priceForSize, formatPrice } from "@/lib/pricing";
import {
  strictSizes,
  strictColors,
  preferenceColors,
  bestMatchSku,
} from "@/lib/variants";
import VariantSelector from "./VariantSelector";
import RequestForm from "./RequestForm";
import { REQUEST_COPY } from "@/data/config";

export default function ProductView({ product, checkoutMode }: { product: Product; checkoutMode?: "live" | "test" | null }) {
  const strict = product.selectionMode === "strict";
  const initialSize = useMemo(
    () => (strict ? strictSizes(product)[0] : SUPPORTED_SIZES[0]),
    [product, strict]
  );
  const initialColor = useMemo(
    () =>
      strict
        ? strictColors(product, initialSize)[0] || ""
        : preferenceColors(product)[0],
    [product, strict, initialSize]
  );
  const [size, setSize] = useState(initialSize);
  const [color, setColor] = useState(initialColor);

  function changeSize(next: string) {
    setSize(next);
    if (strict) {
      const colors = strictColors(product, next);
      setColor(colors[0] || "");
    }
  }

  const price = priceForSize(size);
  const shownPrice=checkoutMode?(["4XL","5XL"].includes(size)?28.99:26.99):price;
  const sku = bestMatchSku(product, size, color);

  return (
    <div>
      <h1 className="font-display text-2xl uppercase leading-tight tracking-tight sm:text-3xl">
        {product.title}
      </h1>
      <p className="mt-3 text-lg font-bold">
        {shownPrice !== null ? formatPrice(shownPrice) : formatPrice(product.fromPrice)}
        <span className="ml-2 text-xs font-normal uppercase tracking-wider text-ink/60">
          shirt only — shipping &amp; taxes not included
        </span>
      </p>
      <p className="mt-1 text-xs uppercase tracking-wider text-ink/60">
        L–3XL {formatPrice(checkoutMode?26.99:24.99)} · 4XL–5XL {formatPrice(checkoutMode?28.99:26.99)}
      </p>

      {!checkoutMode&&<><div className="mt-6">
        <VariantSelector
          product={product}
          size={size}
          color={color}
          onSize={changeSize}
          onColor={setColor}
        />
      </div>

      <div className="mt-8 border border-ink/15 bg-white p-5">
        <p className="text-sm leading-6 text-ink/80">{REQUEST_COPY.intro}</p>
        <div className="mt-4">
          <RequestForm
            productTitle={product.title}
            productHandle={product.handle}
            sku={sku}
            size={size}
            color={color}
            displayedPrice={shownPrice !== null ? formatPrice(shownPrice) : ""}
          />
        </div>
      </div>

      <p className="mt-4 text-xs leading-5 text-ink/60">
        Sending a request is not a purchase and does not place an order. We
        confirm availability, shipping and payment by email before anything is
        printed.
      </p></>}
    </div>
  );
}
