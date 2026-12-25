import type { ProductInfo } from "./schema";

export const domain = "osmosisbeauty.com";
export const categories = ["Skincare", "Wellness", "Makeup"] as const;
export type Category = (typeof categories)[number];
export const limit = 10;
export const perSide = 5;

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
  body_html: string | null;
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
  if (url.origin !== "https://cdn.shopify.com" || url.username || url.password)
    throw Error("Unexpected Shopify image host");
  return {
    sourceUrl: url.href,
    shopifyImageId: sourceId(p.id),
    width: p.width,
    height: p.height,
    alt: p.alt ?? "",
  };
}

function plainText(html: string | null) {
  return (html ?? "")
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function selectProducts(category: Category, products: ShopifyProduct[]) {
  // Never enqueue media for products outside this collection's sample.
  const selected = products.slice(0, limit);
  if (selected.length !== limit)
    throw Error(`Incomplete ${category} collection`);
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
      description: plainText(p.body_html),
      gallery: [...gallery.values()],
      variants,
    };
  });
}

export type Sample = (ReturnType<typeof selectProducts>[number] & {
  info?: ProductInfo;
})[];

export function productUrl(handle: unknown) {
  if (typeof handle !== "string" || !/^[a-z0-9-]+$/.test(handle))
    throw Error("Invalid Shopify product handle");
  return `https://${domain}/products/${handle}`;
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
    if (products.filter((p) => p.category === category).length !== limit)
      throw Error(`Expected ${limit} ${category} products`);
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

// Keep returning products in place even when Shopify changes the sort order.
export function arrange(ids: string[], previous: Map<string, number>) {
  const open = new Set(Array.from({ length: limit }, (_, i) => i));
  const slots = new Map<string, number>();
  for (const id of ids) {
    const slot = previous.get(id);
    if (slot !== undefined && open.delete(slot)) slots.set(id, slot);
  }
  const free = [...open];
  for (const id of ids) if (!slots.has(id)) slots.set(id, free.shift()!);
  return slots;
}
