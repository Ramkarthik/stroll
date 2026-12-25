import assert from "node:assert/strict";
import test from "node:test";
import catalog from "../src/catalog.json" with { type: "json" };
import { greet, answer } from "../src/store/advisor.ts";

const start = greet("Aisha");

test("gift suggestions lead to a specific scent, price, and a less expensive option", () => {
  const gift = answer("I'm buying a gift", start);
  const options = gift.choices.map((choice) => answer(choice, gift));
  assert.deepEqual(
    options.map((reply) => reply.product.id),
    ["muse", "fig", "sol", "noir"],
  );
  const price = answer("how much is it?", options[0]);
  assert.match(price.text, /Rose Muse is \$92 for 50 ml/);
  const cheaper = answer("Anything cheaper?", price);
  assert.equal(cheaper.section, "Fragrance");
  assert.ok(cheaper.product.price < price.product.price);
  assert.match(answer("Anything cheaper?", cheaper).text, /lowest-priced/);
});

test("each product has a contextual greeting and routes to its own section", () => {
  for (const product of catalog) {
    const greeting = greet("Kenji", product);
    assert.ok(
      greeting.text.includes("Kenji") && greeting.text.includes(product.name),
    );
    const more = answer("Tell me more", greeting);
    assert.ok(more.text.includes(product.description));
    assert.equal(answer("where is it?", more).section, product.category);
    const location = answer("Where is " + product.name + "?", start);
    assert.equal(location.product.id, product.id);
    assert.equal(location.section, product.category);
    const next = answer("Another option", more);
    assert.equal(next.section, product.category);
    assert.notEqual(next.product.id, product.id);
  }
  assert.equal(answer("where is coconut souffle?", start).product.id, "mask");
  assert.equal(answer("how much is Soleil d'Or?", start).product.id, "sol");
});

test("find a product presents the catalog by collection", () => {
  const find = answer("Find a product", start);
  const items = find.choices.flatMap((section) => {
    const list = answer(section, find);
    return list.choices.map((choice) => answer(choice, list).product.id);
  });
  assert.deepEqual(items.sort(), catalog.map((p) => p.id).sort());
  assert.equal(
    answer("Where is makeup?", greet("Kenji", catalog[0])).section,
    "Makeup",
  );
});

test("budget recommendations respect the collection and the limit", () => {
  assert.equal(answer("Show me perfumes under $85", start).product, undefined);
  assert.equal(answer("A cleanser under $20", start).product, undefined);
  const rose = answer("A floral fragrance under $100", start);
  assert.equal(rose.product.id, "muse");
  assert.equal(answer("Anything below $92?", rose).product.id, "fig");
  assert.equal(answer("fragrance under $85", start).product, undefined);
  assert.equal(answer("Makeup up to $24", start).product.price, 24);
  assert.ok(answer("Recommend something under $30", start).product.price < 30);
});

test("unknown products, off-topic requests and health questions have bounded replies", () => {
  const cleanser = answer("I'd like a cleanser", start);
  for (const reply of [
    cleanser,
    greet("Aisha", cleanser.product),
    answer("How much is it?", cleanser),
    answer("Where is it?", cleanser),
  ]) {
    assert.doesNotMatch(reply.text, /doctor|allergies|skin concerns/i);
  }
  assert.match(
    answer("Is this safe for allergies?", cleanser).text,
    /can’t confirm.*doctor/,
  );
  assert.match(answer("Do you sell sunscreen?", cleanser).text, /can’t find/);
  assert.equal(answer("Where is sunscreen?", cleanser).product, undefined);
  assert.match(
    answer("who won the election?", start).text,
    /products, prices and directions/,
  );
});
