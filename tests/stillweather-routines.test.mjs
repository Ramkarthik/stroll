import assert from "node:assert/strict";
import test from "node:test";
import products from "../src/stillweather.json" with { type: "json" };
import { stillweatherCatalog } from "../convex/lib/stillweather.ts";
import { candidates, prompt, resolveReply } from "../convex/lib/shopping.ts";
import { answer, assist, greet } from "../src/store/advisor.ts";
import { variantDetails } from "../src/store/catalog.ts";
import { routineTotal } from "../src/store/routines.ts";

const store = {
  brand: "STILLWEATHER",
  categories: ["Cleanse", "Serums", "Moisturize", "Sun Care"],
  products: products.map((p) => ({
    ...p,
    ...variantDetails(p, p.variants[0]),
  })),
};
const find = (name) => store.products.find((p) => p.name.startsWith(name));
const anchor = find("High Noon");
const opening = greet("Aisha", anchor, store);
const question = "Can you build me a routine with this product?";
const roles = (reply) => reply.routine.map((s) => s.role);

test("High Noon stays last even when the advisor is unavailable", async () => {
  const r = await assist(question, "Aisha", opening, {
    ...store,
    askAdvisor: async () => null,
  });
  assert.deepEqual(roles(r), ["Cleanse", "Moisturize", "Protect"]);
  assert.equal(r.routine.at(-1).product.id, anchor.id);
  assert.equal(r.fallback, true);
});

test("every Stillweather product can be the focus of a catalog routine", () => {
  for (const p of store.products) {
    const r = answer(question, greet("Aisha", p, store), store);
    assert.ok(
      r.routine?.some((s) => s.product.id === p.id),
      p.name,
    );
    assert.equal(new Set(roles(r)).size, r.routine.length);
    assert.ok(r.routine.length >= 2 && r.routine.length <= 5);
  }
});

test("time of day, total budget and skin preferences guide the other steps", () => {
  const night = answer(
    "Build an evening routine around Night Ferry for dry skin",
    opening,
    store,
  );
  assert.deepEqual(roles(night), ["Cleanse", "Treat", "Moisturize"]);
  assert.equal(night.routine[0].product.id, find("Soft Rain").id);
  assert.equal(night.routine.at(-1).product.id, find("Night Ferry").id);
  const oily = answer(
    "Build a routine with this for oily skin",
    opening,
    store,
  );
  assert.deepEqual(roles(oily), ["Cleanse", "Treat", "Moisturize", "Protect"]);
  assert.equal(oily.routine[2].product.id, find("Sea Mist").id);
  const cheap = answer("Build a routine around this under ₹87", opening, store);
  assert.equal(routineTotal(cheap.routine), 86);
  assert.equal(cheap.routine.at(-1).product.id, anchor.id);
  assert.equal(
    answer("Build a routine with this under ₹40", opening, store).routine,
    undefined,
  );
  assert.equal(
    answer("Build a night routine around this", opening, store).routine,
    undefined,
  );
});

test("AI steps must match their roles and include the selected sunscreen", () => {
  const input = {
    store: "stillweather",
    advisor: "Aisha",
    question,
    productId: anchor.id,
    variantId: anchor.variantId,
  };
  const options = candidates(input, stillweatherCatalog);
  const context = prompt(input, options);
  assert.deepEqual(context.routinePlan, {
    anchor: 1,
    time: "morning",
    roles: ["Cleanse", "Moisturize", "Protect"],
  });
  const step = (role, name) => ({
    role,
    selection: 1 + options.findIndex((p) => p.id === find(name).id),
    variant: 1,
  });
  const raw = {
    intent: "routine",
    selection: 1,
    variant: 1,
    text: "Here's the morning order.",
    steps: [
      step("Cleanse", "Cool Rinse"),
      step("Moisturize", "Petal Milk"),
      step("Protect", "High Noon"),
    ],
  };
  assert.equal(
    resolveReply(raw, options, input).routine[2].productId,
    anchor.id,
  );
  for (const [index, bad] of [
    [2, step("Protect", "Blue Mile")],
    [1, step("Moisturize", "Night Ferry")],
    [0, step("Cleanse", "Rosebank")],
  ]) {
    const steps = raw.steps.slice();
    steps[index] = bad;
    assert.throws(() => resolveReply({ ...raw, steps }, options, input));
  }
});

test("a text-only follow-up keeps the previous product and rejects a routine that drops it", async () => {
  const textOnly = { text: "Use it last.", choices: [] };
  const incorrect = ["Cool Rinse", "Petal Milk", "Blue Mile"].map((name, i) => {
    const product = find(name);
    return {
      role: ["Cleanse", "Moisturize", "Protect"][i],
      productId: product.id,
      variantId: product.variantId,
    };
  });
  const requests = [];
  const reply = await assist(
    question,
    "Aisha",
    textOnly,
    {
      ...store,
      askAdvisor: async (args) => {
        requests.push(args);
        return { text: "Wrong product", routine: incorrect };
      },
    },
    [
      { reply: opening },
      { question: "When should I use it?", reply: textOnly },
    ],
  );
  assert.equal(requests[0].productId, anchor.id);
  assert.equal(reply.routine.at(-1).product.id, anchor.id);
});
