import test from "node:test";
import assert from "node:assert/strict";
import {
  categories,
  checkSample,
  selectProducts,
  arrange,
} from "../convex/osmosis.ts";
import { fromConvex, collection } from "../src/store/catalog.ts";
import { readCart, changeQuantity, reviewCart } from "../src/store/cart.ts";
import { entrance, route, columnOffset } from "../src/store/layout.ts";
import { answer, greet } from "../src/store/advisor.ts";

function photo(id) {
  return {
    id,
    src: "https://cdn.shopify.com/" + id + ".jpg?v=2",
    width: 700,
    height: 700,
  };
}
function products(start) {
  return Array.from({ length: 11 }, (_, i) => {
    const id = start + i;
    return {
      id,
      title: "Product " + id,
      body_html:
        '<img src="https://example.com/track"><p>Sample &amp; text</p>',
      images: [photo(id), photo(id + 2000)],
      variants: [
        { id: id * 10, title: "Small", price: "20.00", available: true },
        {
          id: id * 10 + 1,
          title: "Large",
          price: "30.00",
          available: true,
          featured_image: photo(id + 1000),
        },
      ],
    };
  });
}
const sample = categories.flatMap((category, i) =>
  selectProducts(category, products(100 * (i + 1))),
);
test("the three collections are limited before media selection", () => {
  checkSample(sample);
  assert.equal(sample.length, 30);
  assert.equal(
    sample.some((p) => p.shopifyProductId === "110"),
    false,
  );
  assert.equal(sample[0].description, "Sample & text");
  assert.deepEqual(
    sample[0].gallery.map((i) => i.sourceUrl),
    [photo(100).src, photo(1100).src],
  );
  const list = products(1);
  list[0].variants[1].featured_image = list[0].images[0];
  assert.equal(selectProducts("Wellness", list)[0].gallery.length, 1);
});
test("reject incomplete, overlapping or off-host imports", () => {
  assert.throws(
    () => selectProducts("Makeup", products(1).slice(0, 9)),
    /Incomplete/,
  );
  assert.throws(
    () => checkSample([...sample.slice(1), sample[1]]),
    /Duplicate/,
  );
  const list = products(1);
  list[0].images[0].src = "https://cdn.shopify.com.invalid/image.jpg";
  assert.throws(() => selectProducts("Makeup", list), /host/);
});
test("reorders retain slots and a new product fills only the vacancy", () => {
  const ids = sample.slice(0, 10).map((p) => p.shopifyProductId);
  const first = arrange(ids, new Map());
  const next = arrange(["new", ...ids.slice(1).reverse()], first);
  assert.equal(next.get("new"), 0);
  for (const id of ids.slice(1)) assert.equal(next.get(id), first.get(id));
});
const store = fromConvex({
  name: "Osmosis Beauty",
  cartEndpoint: "https://osmosisbeauty.com/buy",
  sections: categories,
  products: sample.map((p, i) => ({
    id: p.shopifyProductId,
    name: p.title,
    description: p.description,
    category: p.category,
    side: i % 10 < 5 ? "front" : "back",
    column: 1 + (i % 5),
    facings: 3,
    image: null,
    variants: p.variants.map((v) => ({
      id: v.shopifyVariantId,
      title: v.title,
      price: v.amount,
      available: true,
      image: null,
    })),
  })),
});
test("all thirty shelf groups are reachable and discoverable by the advisor", () => {
  const greeting = greet("Aisha", undefined, store);
  assert.equal(collection(store, "Featured").length, 4);
  for (const p of store.products) {
    const s = store.fixtures.find((s) => s.name === p.category);
    const point = {
      x: s.x + columnOffset(p.column),
      z: s.z + (p.side === "front" ? 1 : -1) * 1.25,
    };
    assert.deepEqual(route(entrance, point).at(-1), point);
    const reply = answer("Where is " + p.name + "?", greeting, store);
    assert.equal(reply.product.id, p.id);
    assert.equal(reply.section, p.category);
  }
});
test("the local cart preserves variant quantities and rejects stale Shopify links", () => {
  let cart = changeQuantity([], "100", "1000", 1);
  cart = changeQuantity(cart, "100", "1000", 1);
  cart = changeQuantity(cart, "100", "1001", 1);
  assert.deepEqual(readCart(JSON.stringify(cart)), cart);
  assert.equal(
    reviewCart(store, cart).url,
    "https://osmosisbeauty.com/buy/1000:2,1001:1?continue_to=/cart",
  );
  assert.equal(
    reviewCart(store, changeQuantity(cart, "101", "9999", 1)).url,
    null,
  );
  assert.equal(
    reviewCart(store, changeQuantity([], "101", "1000", 1)).url,
    null,
  );
  assert.equal(reviewCart(store, []).url, null);
  assert.equal(changeQuantity(cart, "100", "1001", -1).length, 1);
});
