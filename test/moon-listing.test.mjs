import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { priceForSize, formatPriceTiers, STANDARD_PRICES } from "../lib/pricing.ts";

const native = JSON.parse(fs.readFileSync(new URL("../data/native-products.json", import.meta.url), "utf-8"));
const moon = native.find(p => p.handle === "thats-no-moon-sci-fi-crossover-tee");
const boldly = native.find(p => p.handle === "boldly-go-retro-cosmic-stripes-tee");

test("That’s No Moon uses the same three price tiers as BOLDLY GO, without changing legacy prices", () => {
  assert.deepEqual(moon.standardPrices, boldly.standardPrices);
  for (const size of ["L", "XL", "2XL"]) assert.equal(priceForSize(size, moon.standardPrices), 24.99);
  assert.equal(priceForSize("3XL", moon.standardPrices), 26.99);
  for (const size of ["4XL", "5XL"]) assert.equal(priceForSize(size, moon.standardPrices), 28.99);
  assert.equal(priceForSize("6XL", moon.standardPrices), null);
  assert.equal(moon.fromPrice, 24.99);
  assert.equal(formatPriceTiers(moon.standardPrices), "L–2XL $24.99 · 3XL $26.99 · 4XL–5XL $28.99");
  assert.equal(formatPriceTiers(STANDARD_PRICES), "L–3XL $24.99 · 4XL–5XL $26.99");
});

test("owner-confirmed prize supports L–5XL without claiming imported variants or automated stock", () => {
  assert.equal(moon.previewOnly, false);
  assert.equal(boldly.previewOnly,true);
  assert.equal(native.find(p=>p.handle==="skywalker-family-portrait-tee").previewOnly,true);
  assert.equal(moon.selectionMode, "preference");
  assert.deepEqual(moon.colorsKnown, ["Black"]);
  assert.deepEqual(moon.sizesKnown, ["L","XL","2XL","3XL","4XL","5XL"]);
  assert.deepEqual(moon.knownCombos, []);
  assert.equal(moon.gelatoProductId, null);
  assert.equal(moon.urlPath, "/products/" + moon.handle);
  assert.equal(moon.gallery.length, 4);
  assert.deepEqual(moon.primaryImage, moon.gallery[0]);
  assert.equal(new Set(moon.gallery.map(g => g.url)).size, 4);
  for (const image of moon.gallery) {
    assert.ok(image.url.startsWith(moon.urlPath + "/"));
    assert.ok(image.alt.length > 10);
  }
});
