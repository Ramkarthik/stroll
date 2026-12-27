import { assist, greet } from "../src/store/advisor.ts";
import { fromConvex } from "../src/store/catalog.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { stillweatherCatalog } from "../convex/lib/stillweather.ts";
import {
  candidates,
  prompt,
  resolveReply,
  instructions,
  validateQuestion,
} from "../convex/lib/shopping.ts";

const input = {
  store: "stillweather",
  advisor: "Aisha",
  question: "Which moisturizer for humid weather?",
};
test("Stillweather prompts include all aisles, product facts and INR prices", () => {
  const options = prompt(input, candidates(input, stillweatherCatalog)).options;
  assert.equal(options.length, 20);
  assert.equal(new Set(options.map((p) => p.display)).size, 4);
  const gel = options.find((p) => p.name.startsWith("Sea Mist"));
  assert.equal(gel.display, "Moisturize");
  assert.equal(gel.variants[0].currency, "INR");
  assert.equal(gel.info.faqs.length, 2);
  assert.ok(gel.info.ingredients && gel.info.howToUse);
  assert.match(instructions(input.store), /Stillweather/);
  assert.doesNotMatch(instructions(input.store), /Little Interlude/);
});
test("Stillweather filters rupee budgets and rejects incorrect prices", () => {
  const choices = candidates(
    { ...input, question: "Under ₹32" },
    stillweatherCatalog,
  );
  assert.ok(
    choices.length && choices.every((p) => Number(p.preferred.amount) < 32),
  );
  const answer = {
    intent: "product",
    selection: 1,
    variant: 1,
    text: "Try this for ₹999.",
  };
  assert.throws(() => resolveReply(answer, choices, input), /Unknown price/);
  assert.throws(() =>
    resolveReply({ ...answer, text: "Try it for $30." }, choices, input),
  );
});

test("Tell me more carries the greeting and keeps the displayed cleanser in focus", async () => {
  const product = stillweatherCatalog.find(
    (p) => p.name === "Cool Rinse Gel Cleanser",
  );
  const store = fromConvex({
    name: "Stillweather",
    sections: ["Skincare"],
    products: [
      {
        ...product,
        variants: product.variants.map((v) => ({ ...v, price: v.amount })),
      },
    ],
  });
  const opening = greet("Aisha", store.products[0], store);
  const turns = [{ reply: opening }];
  const requests = [];
  store.askAdvisor = async (args) => {
    const request = { ...args, store: "stillweather" };
    assert.ok(validateQuestion(request));
    const options = candidates(request, stillweatherCatalog);
    requests.push(prompt(request, options));
    return {
      text: "It foams lightly.",
      productId: product.id,
      variantId: product.variants[0].id,
    };
  };
  const first = await assist("Tell me more", "Aisha", opening, store, turns);
  assert.equal(requests[0].currentProduct, product.name);
  assert.match(
    requests[0].history[0].reply,
    /What would you like to know about Cool Rinse Gel Cleanser/,
  );
  assert.throws(
    () =>
      resolveReply(
        { intent: "clarify", selection: 0, variant: 0, text: "Which product?" },
        candidates(input, stillweatherCatalog),
        { ...input, question: "Tell me more", productId: product.id },
      ),
    /current product/,
  );
  turns.push({ question: "Tell me more", reply: first });
  const price = await assist("How much is it?", "Aisha", first, store, turns);
  turns.push({ question: "How much is it?", reply: price });
  await assist(
    "When do I use it?",
    "Aisha",
    price,
    store,
    turns,
    undefined,
    true,
  );
  const followUp = requests[1];
  assert.deepEqual(
    followUp.history.map((t) => t.question),
    [undefined, "Tell me more", "How much is it?"],
  );
  assert.match(
    followUp.history[1].reply,
    /It foams lightly\.\nCool Rinse Gel Cleanser/,
  );
  assert.ok(followUp.history[2].reply.includes(price.text));
  assert.equal(followUp.question, "When do I use it?");
});

test("server excludes guarded turns and rejects oversized history", () => {
  const request = {
    ...input,
    history: [
      { question: "Is this safe for my eczema?", reply: "Private reply" },
    ],
  };
  assert.deepEqual(prompt(request, []).history, []);
  assert.equal(
    validateQuestion({ ...input, history: [{ reply: "x".repeat(48001) }] }),
    false,
  );
});
