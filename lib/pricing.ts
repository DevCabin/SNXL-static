/** Single source of truth for customer-facing pricing (PLAN D2). */
export const SUPPORTED_SIZES = ["L", "XL", "2XL", "3XL", "4XL", "5XL"] as const;

export const STANDARD_PRICES: Record<string, number> = {
  L: 24.99,
  XL: 24.99,
  "2XL": 24.99,
  "3XL": 24.99,
  "4XL": 26.99,
  "5XL": 26.99,
};

export const FROM_PRICE = Math.min(...Object.values(STANDARD_PRICES));

export function priceForSize(size: string, prices: Record<string, number> = STANDARD_PRICES): number | null {
  return prices[size] ?? null;
}

export function formatPrice(value: number): string {
  return `$${value.toFixed(2)}`;
}

/** Display contiguous supported size groups that share the same price. */
export function formatPriceTiers(prices: Record<string, number>): string {
  const groups: { sizes: string[]; price: number }[] = [];
  for (const size of SUPPORTED_SIZES) {
    const price = priceForSize(size, prices);
    if (price === null) continue;
    const previous = groups[groups.length - 1];
    if (previous && previous.price === price) previous.sizes.push(size);
    else groups.push({ sizes: [size], price });
  }
  return groups.map(({ sizes, price }) => {
    const label = sizes.length === 1 ? sizes[0] : `${sizes[0]}–${sizes[sizes.length - 1]}`;
    return `${label} ${formatPrice(price)}`;
  }).join(" · ");
}
