import test from "node:test";
import assert from "node:assert/strict";
import { stillweatherCatalog } from "../convex/lib/stillweather.ts";
import {
  candidates,
  prompt,
  resolveReply,
  instructions,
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
