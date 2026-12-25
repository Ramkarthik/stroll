import type { ProductInfo } from "./schema";

import snapshot from "./interlude.json" with { type: "json" };
export const domain = "little-interlude-11689b2c.liquid.mock.shop";
export const name = "Little Interlude";
export const originals = snapshot
  .filter((p) => p.featured)
  .map((p) => String(p.id));
export const categories = ["Skincare", "Haircare", "Makeup"] as const;
export type Category = (typeof categories)[number];
const counts = { Skincare: 9, Haircare: 4, Makeup: 15 };
export function placement(category: Category, slot: number) {
  const perSide = Math.ceil(counts[category] / 2);
  const side = slot < perSide ? ("front" as const) : ("back" as const);
  const count = side === "front" ? perSide : counts[category] - perSide;
  return {
    side,
    column: 3 + (((slot % perSide) - (count - 1) / 2) * 5) / count,
    facings: category === "Makeup" ? 2 : 3,
  };
}

interface Photo {
  id: number;
  src: string;
  width: number;
  height: number;
  alt?: string;
}
interface ShopifyProduct {
  id: number;
  title: string;
  description: string;
  images: Photo[];
  variants: {
    id: number;
    title: string;
    price: string;
    available: boolean;
    featured_image?: Photo | null;
  }[];
}

function sourceId(id: number) {
  if (!Number.isSafeInteger(id) || id <= 0) throw Error("Invalid Shopify ID");
  return String(id);
}

function photo(p: Photo) {
  const url = new URL(p.src);
  if (
    url.origin !== "https://little-interlude-11689b2c.mock.shop" ||
    url.username ||
    url.password
  )
    throw Error("Unexpected Shopify image host");
  return {
    sourceUrl: url.href,
    shopifyImageId: sourceId(p.id),
    width: p.width,
    height: p.height,
    alt: p.alt ?? "",
  };
}

export function selectProducts(category: Category, selected: ShopifyProduct[]) {
  if (selected.length !== counts[category])
    throw Error("Incomplete collection");
  return selected.map((p) => {
    if (!p.title || !p.images[0] || !p.variants.length)
      throw Error("Incomplete product");
    const primary = photo(p.images[0]);
    const gallery = new Map([[primary.sourceUrl, primary]]);
    const variants = p.variants.map((v) => {
      if (
        !/^\d+(\.\d{1,2})?$/.test(v.price) ||
        typeof v.available !== "boolean"
      )
        throw Error("Invalid variant");
      const image = v.featured_image ? photo(v.featured_image) : primary;
      gallery.set(image.sourceUrl, image);
      return {
        shopifyVariantId: sourceId(v.id),
        title: v.title,
        amount: v.price,
        availableForSale: v.available,
        sourceUrl: image.sourceUrl,
      };
    });
    return {
      shopifyProductId: sourceId(p.id),
      category,
      title: p.title,
      description: p.description,
      gallery: [...gallery.values()],
      variants,
    };
  });
}

export type Sample = (ReturnType<typeof selectProducts>[number] & {
  info?: ProductInfo;
})[];

export function inventory(): Sample {
  return categories.flatMap((category) =>
    selectProducts(
      category,
      snapshot.filter((p) => p.category === category),
    ),
  );
}

// Source and image references stay in the importer and database.
export function pageFacts(info?: ProductInfo) {
  if (!info) return;
  const { details, benefits, faqs, howToUse, results, ingredients } = info;
  return { details, benefits, faqs, howToUse, results, ingredients };
}

// Keep question/answer pairs together and ignore changes to image URLs.
export function searchable(
  p: Pick<Sample[number], "title" | "description" | "category" | "info">,
) {
  const parts = [p.title, p.category, p.description.slice(0, 4000)];
  const info = p.info;
  if (info) {
    if (info.details) parts.push("Product details: " + info.details);
    if (info.benefits) parts.push("Benefits: " + info.benefits);
    for (const pair of info.faqs)
      parts.push(`Q: ${pair.question}\nA: ${pair.answer}`);
    if (info.howToUse) parts.push("How to use: " + info.howToUse);
    if (info.results) parts.push("Reported protocol: " + info.results);
    if (info.ingredients) parts.push("Ingredients: " + info.ingredients);
  }
  return parts.join("\n");
}

export function checkSample(products: Sample) {
  for (const category of categories)
    if (
      products.filter((p) => p.category === category).length !==
      counts[category]
    )
      throw Error(`Expected ${counts[category]} ${category} products`);
  const ids = products.map((p) => p.shopifyProductId);
  const variants = products.flatMap((p) =>
    p.variants.map((v) => v.shopifyVariantId),
  );
  if (
    new Set(ids).size !== ids.length ||
    new Set(variants).size !== variants.length
  )
    throw Error("Duplicate Shopify product or variant across collections");
}
