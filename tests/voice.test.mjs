import assert from "node:assert/strict";
import test from "node:test";
import { medical, resolveReply } from "../convex/lib/shopping.ts";
import { answer, assist, greet } from "../src/store/advisor.ts";
import { demo } from "../src/store/catalog.ts";
import { spokenReply } from "../src/store/spokenReply.ts";

const start = greet("Aisha");
const text =
  "Of course, I can help you find one. Which collection would you like to explore?";
const spoken = "Which collection would you like to explore?";
const raw = { intent: "clarify", text, spoken, selection: 0, variant: 0 };
const input = {
  question: "Can you show me something?",
  advisor: "Aisha",
  voice: true,
};

test("a spoken question requests a separate short line and leaves the full answer intact", async () => {
  const requests = [];
  const store = {
    ...demo,
    askAdvisor: async (question) => {
      requests.push(question);
      return resolveReply(raw, [], question);
    },
  };
  const voice = await assist(
    input.question,
    "Aisha",
    start,
    store,
    undefined,
    undefined,
    true,
  );
  const typed = await assist(input.question, "Aisha", voice, store);
  assert.equal(requests[0].voice, true);
  assert.ok(!("voice" in requests[1]));
  assert.equal(voice.text, text);
  assert.equal(typed.text, text);
  assert.equal(spokenReply(voice), spoken);
  assert.equal(typed.spoken, undefined);
  assert.equal(resolveReply(raw, [], requests[1]).spoken, undefined);
});

test("unsafe or invalid audio summaries cannot replace chat or bypass a guarded answer", () => {
  for (const spoken of [
    "Very ".repeat(19),
    "x".repeat(141),
    "https://example.com",
    "It costs $10.",
    "",
  ]) {
    assert.deepEqual(resolveReply({ ...raw, spoken }, [], input), { text });
  }
  const guarded = resolveReply({ ...raw, intent: "medical" }, [], input);
  assert.deepEqual(guarded, { text: medical });
  assert.match(spokenReply(guarded), /doctor/);
});

test("a stale product discards its spoken recommendation too", async () => {
  const reply = await assist(
    "Where is Purify?",
    "Kenji",
    start,
    {
      ...demo,
      askAdvisor: async () => ({
        productId: "missing",
        text: "Try Purify.",
        spoken: "Try Purify.",
      }),
    },
    undefined,
    undefined,
    true,
  );
  assert.match(reply.text, /unavailable/);
  assert.doesNotMatch(spokenReply(reply), /Purify/);
});

test("scripted replies preserve the price, summarize routines, and end on whole sentences", () => {
  const cleanser = answer("I want a cleanser", start);
  assert.match(spokenReply(answer("How much is it?", cleanser)), /\$28/);
  const routine = answer("Build a routine", start);
  assert.match(spokenReply(routine), /3-step.*Cloud Milk/);
  const long = {
    text: "This is $25.50 for 1.5 ounces. " + "Extra detail. ".repeat(20),
  };
  assert.equal(spokenReply(long), "This is $25.50 for 1.5 ounces.");
  for (const reply of [
    cleanser,
    routine,
    long,
    answer("Tell me more", cleanser),
  ]) {
    assert.ok(spokenReply(reply).length <= 140);
    assert.ok(spokenReply(reply).split(/\s+/).length <= 18);
  }
});
