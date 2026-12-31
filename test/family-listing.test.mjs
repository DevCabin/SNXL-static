import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { priceForSize, formatPriceTiers, STANDARD_PRICES } from "../lib/pricing.ts";

const native = JSON.parse(fs.readFileSync(new URL("../data/native-products.json", import.meta.url), "utf-8"));
const family = native.find(p => p.handle === "skywalker-family-portrait-tee");
const boldly = native.find(p => p.handle === "boldly-go-retro-cosmic-stripes-tee");
const moon = native.find(p => p.handle === "thats-no-moon-sci-fi-crossover-tee");

test("Skywalker Family Portrait carries the new three-tier size pricing without changing other tees", () => {
  assert.deepEqual(family.standardPrices, boldly.standardPrices);
  assert.deepEqual(family.standardPrices, moon.standardPrices);
  for (const size of ["L", "XL", "2XL"]) assert.equal(priceForSize(size, family.standardPrices), 24.99);
  assert.equal(priceForSize("3XL", family.standardPrices), 26.99);
  for (const size of ["4XL", "5XL"]) assert.equal(priceForSize(size, family.standardPrices), 28.99);
  assert.equal(priceForSize("6XL", family.standardPrices), null);
  assert.equal(family.fromPrice, 24.99);
  assert.equal(formatPriceTiers(family.standardPrices), "L–2XL $24.99 · 3XL $26.99 · 4XL–5XL $28.99");
  assert.equal(formatPriceTiers(STANDARD_PRICES), "L–3XL $24.99 · 4XL–5XL $26.99");
});

test("family portrait stays preview-only with no confirmed supplier availability or orderable variants", () => {
  assert.equal(family.previewOnly, true);
  assert.equal(family.selectionMode, "preference");
  assert.deepEqual(family.colorsKnown, ["Black"]);
  assert.deepEqual(family.sizesKnown, []);
  assert.deepEqual(family.knownCombos, []);
  assert.equal(family.gelatoProductId, null);
  assert.equal(family.urlPath, "/products/" + family.handle);
  assert.equal(native.length, 3);
  assert.ok(native.filter(p => p.handle !== "thats-no-moon-sci-fi-crossover-tee").every(p => p.previewOnly));
  assert.deepEqual(family.gallery.map(g => g.url), ["lifestyle-mall", "lifestyle-home", "lifestyle-patio"].map(f => family.urlPath + "/" + f + ".webp"));
  assert.deepEqual(family.primaryImage, family.gallery[0]);
  for (const image of family.gallery) assert.ok(image.alt.length > 10);
});
