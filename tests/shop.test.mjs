import test from "node:test";
import assert from "node:assert/strict";
import { inventory, checkSample, searchable } from "../convex/shop.ts";
import { interlude as store } from "../src/store/campaign.ts";
import { collection } from "../src/store/catalog.ts";
import { readCart, changeQuantity, reviewCart } from "../src/store/cart.ts";
import { entrance, route, columnOffset } from "../src/store/layout.ts";
import { answer, greet } from "../src/store/advisor.ts";
import { existsSync } from "node:fs";
test("snapshot matches the mock store and rejects incomplete or duplicate products", () => {
  const sample = inventory();
  checkSample(sample);
  assert.equal(sample.length, 28);
  assert.equal(sample.flatMap((p) => p.variants).length, 44);
  assert.throws(() => checkSample(sample.slice(1)), /Expected/);
  assert.throws(
    () => checkSample([sample[1], ...sample.slice(1)]),
    /Duplicate/,
  );
  assert.match(
    searchable(sample.find((p) => p.title === "Day Off")),
    /Facial Cleansing Balm/,
  );
  for (const product of store.products)
    assert.ok(existsSync("public" + product.image));
  assert.equal(
    new Set(store.products.map((p) => [p.category, p.side, p.column].join("/")))
      .size,
    28,
  );
});
test("all 28 shelf groups are reachable and discoverable by the advisor", () => {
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
test("demo cart validates variants and totals without placing an order", () => {
  let cart = changeQuantity([], "341441", "754845", 2);
  cart = changeQuantity(cart, "341441", "754846", 1);
  assert.deepEqual(readCart(JSON.stringify(cart)), cart);
  assert.equal(reviewCart(store, cart).total, 66);
  assert.ok(reviewCart(store, cart).valid);
  assert.equal(
    reviewCart(store, changeQuantity(cart, "341441", "999", 1)).valid,
    false,
  );
  assert.equal(reviewCart(store, []).valid, false);
  assert.equal(changeQuantity(cart, "341441", "754846", -1).length, 1);
});
