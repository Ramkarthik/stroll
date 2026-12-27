// Pipe a Shopify /products.json export into this script. Never save preview credentials.
import { readFileSync, writeFileSync } from "node:fs";
import { parseFragment } from "parse5";
const sections = {
  Cleanser: "Cleanse",
  "Face Mask": "Cleanse",
  Serum: "Serums",
  "Face Mist": "Serums",
  Moisturizer: "Moisturize",
  "Face Oil": "Moisturize",
  "Lip Balm": "Moisturize",
  Sunscreen: "Sun Care",
};
const text = (node) => node.value ?? node.childNodes.map(text).join("");
const rows = JSON.parse(readFileSync(0, "utf8")).products.filter(
  (p) => p.vendor === "Stillweather",
);
const products = rows
  .map((p) => {
    const v = p.variants[0],
      image = p.images[0]?.src;
    const category = sections[p.product_type];
    if (
      !category ||
      p.variants.length !== 1 ||
      !Number.isSafeInteger(p.id) ||
      !Number.isSafeInteger(v.id) ||
      !/^https:\/\/cdn\.shopify\.com\/s\/files\/[\d/]+files\/stillweather-[a-z-]+\.jpg\?v=\d+$/.test(
        image,
      )
    )
      throw Error("Unexpected product " + p.title);
    const paragraphs = parseFragment(p.body_html).childNodes.filter(
      (n) => n.tagName === "p",
    );
    if (paragraphs.length !== 7)
      throw Error("Unexpected description " + p.title);
    const [description, details, howToUse, ingredients, , , notice] =
      paragraphs.map(text);
    const faqs = paragraphs
      .slice(4, 6)
      .map((n) => ({
        question: text(n.childNodes[0]),
        answer: n.childNodes.slice(1).map(text).join("").trim(),
      }));
    return {
      id: String(p.id),
      name: p.title,
      category,
      description,
      image,
      info: { details: details + " · " + notice, howToUse, ingredients, faqs },
      variants: [
        {
          id: String(v.id),
          title: v.title,
          price: v.price,
          available: v.available,
          image,
        },
      ],
    };
  })
  .sort((a, b) => a.name.localeCompare(b.name));
if (products.length !== 20 || new Set(products.map((p) => p.id)).size !== 20)
  throw Error("Expected 20 distinct products");
writeFileSync(
  new URL("../src/stillweather.json", import.meta.url),
  JSON.stringify(products, null, 2) + "\n",
);
