import test from "node:test";
import assert from "node:assert/strict";
import { answer, assist, greet } from "../src/store/advisor.ts";
import { demo, fromConvex } from "../src/store/catalog.ts";
import {
  readSession,
  saveSession,
  stepRefs,
  updateConcerns,
} from "../src/store/advisorSession.ts";
import { routineTotal } from "../src/store/routines.ts";
import {
  candidates,
  prompt,
  resolveReply,
  validateQuestion,
} from "../convex/lib/shopping.ts";

const start = greet("Aisha");
const names = (reply) => reply.routine.map((s) => s.product.name);
const products = [
  ["Cloud Wash", "A gentle face wash with a rich lather."],
  ["Soft Mist", "A nutrient-rich face toner."],
  ["Night Silk", "A decadent night cream."],
  ["Daily Dew", "A lightweight daily face moisturizer."],
  ["Fresh", "A floral face toner."],
].map(([name, description], i) => ({
  id: String(i + 1),
  name,
  description,
  category: "Skincare",
  variants: ["50 mL", "200 mL", "Sample"].map((title, j) => ({
    id: String(10 * (i + 1) + j),
    title,
    price: String(20 + j * 10),
    amount: String(20 + j * 10),
    available: j !== 2,
  })),
}));
const store = fromConvex({
  name: "Test Shop",
  sections: ["Skincare"],
  products,
});
const question = { advisor: "Aisha", question: "Build my skincare routine" };
const raw = {
  intent: "routine",
  selection: 0,
  variant: 0,
  text: "Here’s the order.",
  steps: [
    { role: "Cleanse", selection: 1, variant: 2 },
    { role: "Prep", selection: 2, variant: 1 },
    { role: "Moisturize", selection: 3, variant: 1 },
  ],
};

test("concerns accumulate, respect corrections and don't infer someone else's condition", () => {
  const dry = updateConcerns([], "My skin is dry and sensitive");
  assert.deepEqual(dry, ["dry skin", "sensitive skin"]);
  assert.deepEqual(
    updateConcerns(dry, "Actually I'm not sensitive, I also have redness"),
    ["dry skin", "redness"],
  );
  assert.deepEqual(updateConcerns(dry, "My friend has acne"), dry);
  assert.deepEqual(updateConcerns([], "Is this safe for allergies?"), []);
  assert.deepEqual(updateConcerns(dry, "Please avoid fragrance"), [
    ...dry,
    "avoid fragrance",
  ]);
  assert.deepEqual(updateConcerns(dry, "forget my concerns"), []);
});

test("session holds only labels and step references and tolerates stale or disabled storage", (t) => {
  const data = new Map();
  const original = Object.getOwnPropertyDescriptor(
    globalThis,
    "sessionStorage",
  );
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    value: {
      setItem: (k, v) => data.set(k, v),
      getItem: (k) => data.get(k),
      removeItem: (k) => data.delete(k),
    },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "sessionStorage", original);
    else delete globalThis.sessionStorage;
  });
  const first = answer("Build a routine for dry skin", start);
  saveSession(demo, first);
  const [key, value] = [...data][0];
  assert.deepEqual(JSON.parse(value), {
    concerns: ["dry skin"],
    routine: stepRefs(first.routine),
  });
  assert.deepEqual(readSession(demo).routine, first.routine);
  assert.deepEqual(readSession(store), { concerns: [], routine: [] });
  assert.deepEqual(readSession({ ...demo, products: [] }), {
    concerns: ["dry skin"],
    routine: [],
  });
  data.set(key, "invalid");
  assert.deepEqual(readSession(demo), { concerns: [], routine: [] });
  saveSession(demo, { concerns: [], routine: [] });
  assert.equal(data.size, 0);
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    get() {
      throw Error("disabled");
    },
  });
  saveSession(demo, first);
  assert.deepEqual(readSession(demo), { concerns: [], routine: [] });
});

test("a product for a routine stays a single pick, multiple complementary items form steps", () => {
  const first = answer("I need a cleanser for my routine", start);
  assert.equal(first.product.id, "milk");
  assert.equal(first.routine, undefined);
  const pair = answer("Recommend a cleanser and serum", first);
  assert.deepEqual(names(pair), ["Cloud Milk Cleanser", "Morning Dew Serum"]);
  assert.equal(routineTotal(pair.routine), 72);
  assert.equal(answer("Build a routine under $50", first).routine, undefined);
  assert.equal(answer("Build a two-step routine", first).routine.length, 2);
});

test("a concern revises just conflicting steps and explains missing alternatives", () => {
  const first = answer("Build a routine", start);
  const edit = answer("My skin is sensitive", first);
  assert.deepEqual(names(edit), [
    "Cloud Milk Cleanser",
    "Morning Dew Serum",
    "Cashmere Cream",
  ]);
  assert.match(edit.changes.join(" "), /Rosewater Essence.*Morning Dew Serum/);
  const next = answer("I'm also acne prone", edit);
  assert.deepEqual(names(next), ["Cloud Milk Cleanser", "Morning Dew Serum"]);
  assert.match(next.changes.join(" "), /Cashmere Cream.*replacement/);
  assert.equal(answer("Recommend a cleanser", next).product.id, "milk");
});

test("connected revisions preserve order, compatible sizes, and session context across advisors", async () => {
  const requests = [];
  const connected = {
    ...store,
    askAdvisor: async (input) => {
      const options = candidates(input, products);
      requests.push(prompt(input, options));
      const response =
        requests.length === 1
          ? raw
          : requests.length === 2
            ? {
                ...raw,
                intent: "revise",
                steps: [{ role: "Moisturize", selection: 4, variant: 1 }],
              }
            : {
                intent: "product",
                selection: 1,
                variant: 1,
                text: "Try Cloud Wash.",
              };
      return resolveReply(response, options, input);
    },
  };
  const first = await assist(question.question, "Aisha", start, connected);
  assert.deepEqual(names(first), ["Cloud Wash", "Soft Mist", "Night Silk"]);
  assert.equal(routineTotal(first.routine), 70);
  const edit = await assist(
    "I have oily skin",
    "Kenji",
    greet("Kenji"),
    connected,
    undefined,
    first,
  );
  assert.deepEqual(requests[1].concerns, ["oily skin"]);
  assert.equal(requests[1].routine[0].role, "Cleanse");
  assert.equal(requests[1].options[0].variants[1].selected, true);
  assert.equal(edit.routine[0].product.size, "200 mL");
  assert.deepEqual(names(edit), ["Cloud Wash", "Soft Mist", "Daily Dew"]);
  assert.deepEqual(edit.changes, ["I replaced Night Silk with Daily Dew."]);
  const single = await assist("Show me a cleanser", "Aisha", edit, connected);
  assert.equal(single.product.id, "1");
  assert.deepEqual(requests[2].concerns, ["oily skin"]);
});

test("offline revisions can swap multiple conflicts without dropping a rich lather", async () => {
  const original = answer("Build a routine", start, {
    ...store,
    products: [store.products[4], ...store.products],
  });
  assert.deepEqual(names(original), ["Cloud Wash", "Fresh", "Night Silk"]);
  const edit = await assist(
    "My skin is oily and sensitive",
    "Aisha",
    original,
    { ...store, askAdvisor: async () => null },
  );
  assert.ok(edit.fallback);
  assert.deepEqual(names(edit), ["Cloud Wash", "Soft Mist", "Daily Dew"]);
  assert.equal(edit.changes.length, 2);
});

test("medical questions stay local and health labels aren't forwarded in future prompts", async () => {
  const requests = [];
  const connected = {
    ...store,
    askAdvisor: async (input) => {
      requests.push(input);
      return null;
    },
  };
  const first = await assist(
    "I have eczema. Is this safe?",
    "Aisha",
    start,
    connected,
  );
  assert.match(first.text, /doctor/);
  assert.deepEqual(first.concerns, ["eczema"]);
  assert.equal(requests.length, 0);
  const next = await assist("Build a routine", "Kenji", first, connected, [
    { question: "I have eczema. Is this safe?", reply: first },
  ]);
  assert.deepEqual(next.concerns, ["eczema"]);
  assert.doesNotMatch(JSON.stringify(requests), /eczema/);
});

test("validation rejects invalid references, duplicate steps, unavailable variants and over-budget routines", () => {
  const options = candidates(question, products);
  const routine = resolveReply(raw, options, question).routine;
  assert.ok(validateQuestion({ ...question, routine }));
  assert.equal(
    validateQuestion({ ...question, routine: [...routine, routine[0]] }),
    false,
  );
  assert.equal(
    validateQuestion({ ...question, concerns: ["x".repeat(41)] }),
    false,
  );
  for (const patch of [
    { selection: 1 },
    { role: "Cleanse" },
    { variant: 3 },
    { selection: 99 },
    { role: "Invented" },
  ]) {
    assert.throws(() =>
      resolveReply(
        { ...raw, steps: [raw.steps[0], { ...raw.steps[1], ...patch }] },
        options,
        question,
      ),
    );
  }
  assert.throws(() =>
    resolveReply(raw, options, { ...question, question: "Routine under $70" }),
  );
  assert.throws(() =>
    resolveReply(
      {
        ...raw,
        intent: "revise",
        steps: [{ role: "Lips", selection: 4, variant: 1 }],
      },
      options,
      { ...question, routine },
    ),
  );
  const noMatch = resolveReply(
    {
      ...raw,
      intent: "revise",
      steps: [{ role: "Prep", selection: 0, variant: 0 }],
    },
    options,
    { ...question, routine },
  );
  assert.deepEqual(noMatch.routine, [routine[0], routine[2]]);
});

test("a stated fragrance exclusion updates the routine locally even alongside an allergy disclosure", async () => {
  const first = answer("Build a routine", start);
  const edit = await assist("I'm allergic to fragrance", "Kenji", first, {
    ...demo,
    askAdvisor: async () => assert.fail("must stay local"),
  });
  assert.match(edit.text, /doctor/);
  assert.match(edit.changes.join(" "), /Rosewater Essence.*Morning Dew Serum/);
  assert.deepEqual(edit.concerns, ["avoid fragrance", "allergies"]);
});

test("a saved ingredient preference steers later single picks and routines", () => {
  const sensitive = answer("I want to avoid fragrance", start);
  const next = answer("Recommend a cleanser", sensitive);
  assert.match(next.product.description, /fragrance-free/);
  assert.equal(answer("Recommend an essence", sensitive).product, undefined);
  const first = answer("Build my routine", sensitive);
  assert.ok(!names(first).includes("Rosewater Essence"));
});

test("a routine search includes alternatives outside the first six results", () => {
  const unrelated = Array.from({ length: 6 }, (_, i) => ({
    ...products[0],
    id: String(100 + i),
    category: "Makeup",
  }));
  const options = candidates(question, [...unrelated, ...products]);
  assert.ok(options.some((option) => option.name === "Daily Dew"));
});
