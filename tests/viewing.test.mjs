import test from "node:test";
import assert from "node:assert/strict";
import { interlude } from "../src/store/campaign.ts";
import { viewedProduct } from "../src/store/catalog.ts";

test("friend activity resolves the exact option without changing the shopper's catalog", () => {
  const item = interlude.products.find((p) => p.variants.length > 1);
  const option = item.variants.at(-1);
  const original = item.variantId;
  const viewed = viewedProduct(interlude, {
    productId: item.id,
    variantId: option.id,
  });
  assert.equal(viewed.variantId, option.id);
  assert.equal(viewed.price, Number(option.price));
  assert.equal(viewed.size, option.title.split("|").at(-1).trim());
  assert.equal(item.variantId, original);
});

test("closed details and stale IDs leave no product card", () => {
  assert.equal(viewedProduct(interlude, null), undefined);
  assert.equal(viewedProduct(interlude, { productId: "missing" }), undefined);
  assert.equal(
    viewedProduct(interlude, {
      productId: interlude.products[0].id,
      variantId: "missing",
    }),
    undefined,
  );
});
