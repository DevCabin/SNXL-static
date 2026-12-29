import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { priceForSize, formatPriceTiers, STANDARD_PRICES } from "../lib/pricing.ts";
const nativeProducts = JSON.parse(fs.readFileSync(new URL("../data/native-products.json", import.meta.url), "utf-8"));
const boldly = nativeProducts.find(p => p.handle === "boldly-go-retro-cosmic-stripes-tee");
test("BOLDLY GO uses its own size-based prices", () => {
  for (const size of ["L", "XL", "2XL"]) assert.equal(priceForSize(size, boldly.standardPrices), 24.99);
  assert.equal(priceForSize("3XL", boldly.standardPrices), 26.99);
  for (const size of ["4XL", "5XL"]) assert.equal(priceForSize(size, boldly.standardPrices), 28.99);
  assert.equal(priceForSize("4XL"), 26.99);
  assert.equal(priceForSize("5XL"), 26.99);
  assert.equal(priceForSize("6XL", boldly.standardPrices), null);
});
test("the visible size ranges match the selected price and legacy prices", () => {
  assert.equal(formatPriceTiers(boldly.standardPrices), "L–2XL $24.99 · 3XL $26.99 · 4XL–5XL $28.99");
  assert.equal(formatPriceTiers(STANDARD_PRICES), "L–3XL $24.99 · 4XL–5XL $26.99");
});
