import test from "node:test";
import assert from "node:assert/strict";
import { readProductPage } from "../convex/lib/productPage.ts";
import { productUrl, searchable, pageFacts } from "../convex/osmosis.ts";
import { candidates, prompt } from "../convex/lib/shopping.ts";
import { conflict } from "../src/store/routines.ts";

const url = productUrl("sample-serum");
function panel(content) {
  return `<input value="123" name="product-id">
    <details><summary>Ingredients</summary>Unrelated menu</details>
    <div class="product-custom-field__content">${content}</div>`;
}
function section(label, body) {
  return `<details><summary><span>${label}</span></summary>
   <div class="accordion__content"><div class="prose">${body}</div></div></details>`;
}
const page = panel(
  [
    section(
      "Product Details",
      "<p>Light &amp; fluid</p><script>Discard</script>",
    ),
    section("Benefits", "<ul><li>Soft finish</li><li>Light feel</li></ul>"),
    section(
      "FAQs",
      section("When?", "After <b>cleansing</b>.") +
        section("What&#39;s inside?", "<p>Jojoba.</p>"),
    ),
    section("How to Use", "Apply evenly."),
    section(
      "Results",
      '<p>Part of a three-product routine</p><img src="//osmosisbeauty.com/cdn/shop/files/example.jpg?v=1" alt="Example">',
    ),
    section("Ingredients", "Water, Lemon Peel Oil, Fragrance."),
  ].join(""),
);
const info = readProductPage(page, "123", url);

test("product sections exclude navigation and preserve each nested FAQ and protocol", () => {
  assert.equal(info.details, "Light & fluid");
  assert.equal(info.benefits, "Soft finish\nLight feel");
  assert.deepEqual(info.faqs, [
    { question: "When?", answer: "After cleansing." },
    { question: "What's inside?", answer: "Jojoba." },
  ]);
  assert.equal(info.ingredients, "Water, Lemon Peel Oil, Fragrance.");
  assert.equal(info.resultsImage.alt, "Example");
  assert.equal(info.results, "Part of a three-product routine");
  assert.deepEqual(readProductPage(panel(""), "123", url), {
    sourceUrl: url,
    faqs: [],
  });
  assert.throws(() => readProductPage(page, "456", url));
  assert.throws(() => readProductPage("No product here", "123", url));
  assert.throws(() =>
    readProductPage(
      panel(section("FAQs", section("Question?", ""))),
      "123",
      url,
    ),
  );
  assert.throws(() => productUrl("../unrelated"));
});

test("label text follows the exact image version and unknown labels stay unverified", () => {
  const label = panel(
    section(
      "Ingredients",
      '<img src="//osmosisbeauty.com/cdn/shop/files/SkinClarifier_SupplementFactBox_011724.webp?v=1758077476&amp;width=1200">',
    ),
  );
  assert.match(readProductPage(label, "123", url).ingredients, /lobelia/i);
  const changed = readProductPage(
    label.replace("1758077476", "99999"),
    "123",
    url,
  );
  assert.equal(changed.ingredients, undefined);
  assert.match(changed.ingredientsImage.url, /v=99999/);
  assert.throws(() =>
    readProductPage(
      label.replace("osmosisbeauty.com", "example.com"),
      "123",
      url,
    ),
  );
});

test("all supplied facts reach both search and the model, and FAQ edits invalidate a vector", () => {
  const product = {
    title: "Sample",
    category: "Skincare",
    description: "x".repeat(4000),
    info,
  };
  const text = searchable(product);
  const facts = pageFacts(info);
  const input = { question: "Show me a serum", advisor: "Aisha" };
  const options = candidates(input, [
    {
      ...product,
      id: "123",
      name: "Sample",
      info: facts,
      variants: [{ available: true, id: "456", title: "Small", amount: "20" }],
    },
  ]);
  const context = prompt(input, options).options[0].info;
  for (const fact of [
    info.details,
    info.benefits,
    info.ingredients,
    info.results,
    info.howToUse,
    ...info.faqs.flatMap((f) => [f.question, f.answer]),
  ]) {
    assert.ok(text.includes(fact));
    assert.ok(JSON.stringify(context).includes(JSON.stringify(fact)));
  }
  assert.doesNotMatch(text + JSON.stringify(context), /https?:|example.jpg/);
  assert.notEqual(
    text,
    searchable({ ...product, info: { ...info, faqs: info.faqs.slice(0, 1) } }),
  );
  assert.equal(
    text,
    searchable({ ...product, info: { ...info, resultsImage: undefined } }),
  );
  assert.equal(
    searchable({ ...product, info: { sourceUrl: url, faqs: [] } }),
    searchable({ ...product, info: undefined }),
  );
});

test("routine exclusions check the ingredient panel without treating citrus peel oil as a peel", () => {
  const product = {
    name: "Test",
    category: "Skincare",
    description: "Serum",
    info: pageFacts(info),
  };
  assert.equal(conflict(product, ["avoid fragrance"]), "avoid fragrance");
  assert.equal(conflict(product, ["avoid exfoliants"]), undefined);
});
