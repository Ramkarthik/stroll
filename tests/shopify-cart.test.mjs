import test from "node:test";
import assert from "node:assert/strict";
import {
  reviewCart,
  chatCheckout,
  changeQuantity,
  routineAdditions,
} from "../src/store/cart.ts";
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

test("adding a routine preserves existing quantities and exact Shopify variants", () => {
  const refs = [a, b].map((p) => ({
    productId: p.id,
    variantId: p.variants[0].id,
  }));
  const all = routineAdditions([], refs);
  assert.deepEqual(
    all.map((l) => l.quantity),
    [1, 1],
  );
  const missing = routineAdditions(first, refs);
  assert.deepEqual(missing, [all[1]]);
  const cart = [...first, ...missing];
  assert.deepEqual(routineAdditions(cart, refs), []);
  assert.equal(
    reviewCart(shop, cart).cartUrl,
    `https://example.myshopify.com/cart/${refs[0].variantId}:2,${refs[1].variantId}:1?storefront=true`,
  );
  assert.deepEqual(
    routineAdditions(changeQuantity([], a.id, "different", 1), refs),
    all,
  );
  assert.equal(routineAdditions([], [refs[0], { productId: b.id }]), undefined);
});

test("chat checkout uses only displayed variants and preserves their quantities", () => {
  const [one, two, other] = products.map((p) => ({
    productId: p.id,
    variantId: p.variants[0].id,
  }));
  const lines = changeQuantity(first, other.productId, other.variantId, 3);
  assert.equal(
    chatCheckout(shop, lines, [two]).url,
    shop.cartEndpoint + "cart/" + two.variantId + ":1",
  );
  const routine = chatCheckout(shop, lines, [one, two]);
  assert.equal(
    routine.url,
    shop.cartEndpoint + "cart/" + one.variantId + ":2," + two.variantId + ":1",
  );
  assert.equal(
    routine.total,
    2 * Number(a.variants[0].price) + Number(b.variants[0].price),
  );
  assert.deepEqual(
    lines.map((l) => l.quantity),
    [2, 3],
  );
  assert.equal(
    chatCheckout(shop, lines, [one, { productId: b.id, variantId: "999" }]),
    undefined,
  );
  assert.equal(
    chatCheckout({ ...shop, checkout: undefined }, lines, [one]),
    undefined,
  );
});
