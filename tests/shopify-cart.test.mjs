import test from "node:test";
import assert from "node:assert/strict";
import { reviewCart, changeQuantity } from "../src/store/cart.ts";
import products from "../src/stillweather.json" with { type: "json" };

const shop = {
  checkout: "shopify",
  cartEndpoint: "https://example.myshopify.com/",
  products,
};
const [a, b] = products;
const first = changeQuantity([], a.id, a.variants[0].id, 2);
test("Shopify cart link uses variant IDs and quantities, without preview parameters", () => {
  const lines = changeQuantity(first, b.id, b.variants[0].id, 1);
  const result = reviewCart(shop, lines);
  assert.equal(
    result.cartUrl,
    `https://example.myshopify.com/cart/${a.variants[0].id}:2,${b.variants[0].id}:1?storefront=true`,
  );
  assert.equal(
    reviewCart({ ...shop, checkout: undefined }, lines).cartUrl,
    undefined,
  );
});
test("empty, stale, sold-out and invalid carts cannot redirect", () => {
  for (const lines of [
    [],
    [...first, { ...first[0], shopifyVariantId: "0" }],
    [{ ...first[0], quantity: -1 }],
  ]) {
    assert.equal(reviewCart(shop, lines).cartUrl, undefined);
  }
  const unavailable = {
    ...a,
    variants: [{ ...a.variants[0], available: false }],
  };
  assert.equal(
    reviewCart({ ...shop, products: [unavailable] }, first).cartUrl,
    undefined,
  );
});
