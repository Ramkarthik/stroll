import { parse, type DefaultTreeAdapterTypes as HTML } from "parse5";
import type { ProductInfo } from "../schema";

// Ingredient names (including capsule materials) checked against the public
// label images. Never reuse a transcription after the merchant changes a label.
const labels = new Map([
  [
    "SkinClarifier_SupplementFactBox_011724.webp?v=1758077476",
    "Mullein leaf powder, plantain leaf powder, lobelia herb powder, lactase, elecampane root powder, serrapeptase. Other ingredients: hypromellose (capsule), microcrystalline cellulose, maltodextrin.",
  ],
  [
    "SkinAid_SupplementFactBox_021224.png?v=1758082721",
    "Vitamin A (beta carotene), organic psyllium husk (Plantago ovata) seed husk powder, organic triphala (Emblica officinalis, Terminalia chebula, Terminalia belerica) whole plant powder. Other ingredients: rice flour, hypromellose (vegetable capsule).",
  ],
  [
    "DigestiveSupport_SupplementFactBox_011724.webp?v=1758077226",
    "Enzyme blend: protease, bromelain, papain, peptidase, trypsin, chymotrypsin, pancreatin 11X (protease, amylase, lipase), cellulase, lactase, lipase, amylase, acid stable protease. Other ingredients: vegetable capsule (vegetable cellulose and water), MCT.",
  ],
  [
    "Elevate_SupplementFactBox_021224.webp?v=1758082100",
    "Thiamine (thiamine HCl), riboflavin, niacin (nicotinic acid), calcium (calcium pyruvate), magnesium (magnesium chelate), pyruvate (calcium pyruvate), turmeric (Curcuma longa) root extract, Tribulus terrestris fruit extract, astragalus root extract, coenzyme Q10, alpha lipoic acid, L-aspartic acid, reishi mushroom (Ganoderma lucidum) whole plant powder, citric acid, saffron (Crocus sativus) stigma extract, Himalayan pink sea salt, creatine monohydrate. Other ingredients: delayed release hypromellose (acid resistant vegetable capsule), potassium citrate, rice extract, rice fiber.",
  ],
  [
    "SkinDefense_SupplementFactBox_053124.png?v=1758077005",
    "N-acetyl cysteine, activated carbon/charcoal, glutathione S-transferase, sodium thiosulfate, L-ornithine, MSM, sodium butyrate, silica, DIM (diindolylmethane). Other ingredients: hydroxypropyl methylcellulose, vegetable stearate.",
  ],
  [
    "HormoneReliefElixir_SupplementFactBox_071725.jpg?v=1773245435",
    "Natural spring water.",
  ],
  [
    "ImmuneDefenseElixir_SupplementFactBox_071725.jpg?v=1773242178",
    "Natural spring water.",
  ],
  [
    "Recovery_SupplementFactBox_080124version.jpg?v=1762957609",
    "Sea buckthorn fruit oil, sea buckthorn seed oil, sea buckthorn pulp oil, organic macadamia nut oil. Label lists omega-3 (ALA), omega-6 (linoleic acid), omega-7 (vaccenic acid, palmitoleic acid), omega-9 (oleic acid). Contains macadamia (tree nut).",
  ],
  [
    "Regenerate_SupplementFactBox_011724.webp?v=1758081854",
    "Vitamin D (cholecalciferol), selenium (selenomethionine), copper (copper gluconate), beef liver extract, alpha ketoglutarate, vitamin K2 (menaquinone-7), glutamine, isoleucine, leucine, lysine, methionine, phenylalanine, tyrosine, threonine, tryptophan, valine, histidine, proline, arginine, glycine. Other ingredients: hypromellose (capsule), microcrystalline cellulose.",
  ],
  [
    "SkinPerfectionElixir_SupplementFactBox_071725.jpg?v=1773245290",
    "Natural spring water.",
  ],
]);

function attr(element: HTML.Element, name: string) {
  return element.attrs.find((a) => a.name === name)?.value;
}

// Stop descending at each match so nested FAQ accordions are read only
// within their own section, in document order.
function find(
  root: HTML.ParentNode,
  matches: (element: HTML.Element) => boolean,
) {
  const result: HTML.Element[] = [];
  function visit(node: HTML.ParentNode) {
    for (const child of node.childNodes) {
      if (!("tagName" in child)) continue;
      if (matches(child)) result.push(child);
      else visit(child);
    }
  }
  visit(root);
  return result;
}

function text(node: HTML.Node): string {
  if ("value" in node) return node.value;
  if (
    !("childNodes" in node) ||
    ["script", "style", "summary", "template"].includes(node.nodeName)
  )
    return "";
  const content = node.childNodes.map(text).join("");
  return ["p", "li", "br", "div"].includes(node.nodeName)
    ? content + "\n"
    : content;
}

function clean(node: HTML.Node) {
  return text(node)
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n[\s]*/g, "\n")
    .trim();
}

function heading(node: HTML.Element) {
  const summary = node.childNodes.find((c) => c.nodeName === "summary");
  if (!summary || !("childNodes" in summary))
    throw Error("Missing product section heading");
  return summary.childNodes.map(text).join("").replace(/\s+/g, " ").trim();
}

function pageImage(section: HTML.Element, sourceUrl: string) {
  const [image] = find(section, (e) => e.tagName === "img");
  if (!image) return;
  const src = attr(image, "src");
  if (!src) throw Error("Missing product section image");
  const url = new URL(src, sourceUrl);
  if (
    url.origin !== new URL(sourceUrl).origin ||
    !url.pathname.startsWith("/cdn/shop/files/") ||
    url.username ||
    url.password
  )
    throw Error("Unexpected product section image host");
  return { url: url.href, alt: attr(image, "alt") ?? "" };
}

export function readProductPage(
  html: string,
  productId: string,
  sourceUrl: string,
): ProductInfo {
  const root = parse(html);
  const [input] = find(
    root,
    (e) => e.tagName === "input" && attr(e, "name") === "product-id",
  );
  const [panel] = find(
    root,
    (e) =>
      !!attr(e, "class")
        ?.split(/\s+/)
        .includes("product-custom-field__content"),
  );
  if (!input || attr(input, "value") !== productId || !panel)
    throw Error("Unexpected Osmosis product page: " + sourceUrl);
  const info: ProductInfo = { sourceUrl, faqs: [] };
  const details = (e: HTML.Element) => e.tagName === "details";
  for (const section of find(panel, details)) {
    const key = heading(section).toLowerCase();
    if (key === "faqs" || key === "faq") {
      const items = find(section, details);
      if (!items.length) throw Error("Unrecognized FAQ format: " + sourceUrl);
      for (const item of items) {
        const question = heading(item),
          answer = clean(item);
        if (!question || !answer)
          throw Error("Incomplete product FAQ: " + sourceUrl);
        info.faqs.push({ question, answer });
      }
      continue;
    }
    const value = clean(section);
    if (key === "product details" && value) info.details = value;
    if (key === "benefits" && value) info.benefits = value;
    if (key === "how to use" && value) info.howToUse = value;
    if (key === "results") {
      if (value) info.results = value;
      const image = pageImage(section, sourceUrl);
      if (image) info.resultsImage = image;
    }
    if (key === "ingredients") {
      const image = pageImage(section, sourceUrl);
      if (image) info.ingredientsImage = image;
      if (value) info.ingredients = value;
      else if (image) {
        const url = new URL(image.url);
        const transcription = labels.get(
          url.pathname.slice("/cdn/shop/files/".length) +
            "?v=" +
            url.searchParams.get("v"),
        );
        if (transcription) info.ingredients = transcription;
      }
    }
  }
  return info;
}
