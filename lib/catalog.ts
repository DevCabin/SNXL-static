import type { Catalog, Product } from "./types";
import raw from "@/data/catalog.json";
import nativeProducts from "@/data/native-products.json";
import { FEATURED_HANDLES } from "@/data/config";

const importedCatalog = raw as unknown as Catalog;
const native = (nativeProducts as Product[]).filter(
  product => !product.previewOnly || process.env.VERCEL_ENV !== "production"
);
// Native designs are a separate source so regeneration of the legacy import
// cannot erase them. Drafts appear in local/preview builds, not production.
const catalog: Catalog = {
  ...importedCatalog,
  products: [...native, ...importedCatalog.products],
};

export function getCatalog(): Catalog {
  return catalog;
}

export function getProducts(): Product[] {
  return catalog.products;
}

export function getByHandle(handle: string): Product | undefined {
  return catalog.products.find(p => p.handle === handle);
}

// Prize selection is separate from the shop. Production exposes only explicitly
// approved prize records, even when a design remains hidden from the catalog.
export function getPrizeByHandle(handle: string): Product | undefined {
  if (process.env.VERCEL_ENV !== "production") return getByHandle(handle);
  const approved = (process.env.SNXL_TRIVIA_APPROVED_PRIZES || "").split(",").map(v => v.trim()).filter(Boolean);
  if (!approved.includes(handle)) return undefined;
  return getByHandle(handle) || (nativeProducts as Product[]).find(p => p.handle === handle);
}

export function getPrizeProducts(): Product[] {
  if (process.env.VERCEL_ENV !== "production") return getProducts();
  return (process.env.SNXL_TRIVIA_APPROVED_PRIZES || "").split(",").map(v => getPrizeByHandle(v.trim())).filter((p): p is Product => Boolean(p));
}

export function getFeatured(): Product[] {
  return FEATURED_HANDLES.map(h => getByHandle(h)).filter(
    (p): p is Product => Boolean(p)
  );
}

export function getTags(): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const p of catalog.products) {
    for (const t of p.tags) counts.set(t, (counts.get(t) || 0) + 1);
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export function getRelated(product: Product, limit = 4): Product[] {
  return catalog.products
    .filter(p => p.handle !== product.handle && p.tags.some(t => product.tags.includes(t)))
    .slice(0, limit);
}
