import type { Viewing } from "../../convex/schema";
import { originals } from "../../convex/shop.ts";
import { sections, type Product, type Section, type Feed } from "./layout.ts";
import sample from "../catalog.json" with { type: "json" };
import type { Guidance, Question } from "../../convex/lib/shopping.ts";

import type { Campaign } from "./campaign.ts";

export type Storefront = {
  campaign?: Campaign;
  sharedVisits?: boolean;
  name: string;
  brand: string;
  currencySymbol?: string;
  cartEndpoint?: string;
  checkout?: "shopify";
  askAdvisor?: (input: Question) => Promise<Guidance | null>;
  voice?: {
    transcribe: (input: {
      audio: ArrayBuffer;
      format: "webm" | "mp4" | "ogg";
    }) => Promise<string | null>;
    synthesize: (input: {
      advisor: Question["advisor"];
      text: string;
    }) => Promise<ArrayBuffer | null>;
  };
  products: Product[];
  fixtures: { name: Section; x: number; z: number }[];
  categories: Section[];
};
export const demo: Storefront = {
  name: "Lumière Beauty",
  brand: "LUMIÈRE",
  products: sample,
  fixtures: [...sections],
  categories: sections.map((s) => s.name),
};

export function fromConvex(feed: Feed): Storefront {
  const names: Section[] = ["Skincare", "Haircare", "Makeup", "Featured"];
  return {
    name: feed.name,
    brand: feed.name.toUpperCase(),
    cartEndpoint: feed.cartEndpoint,
    fixtures: sections.map((s, i) => ({ ...s, name: names[i] })),
    categories: feed.sections,
    products: feed.products.map((item) => {
      const variant =
        item.variants.find((v) => v.available) ?? item.variants[0];
      const shape = /lip/i.test(
        item.name + " " + item.description.split(".")[0],
      )
        ? "lip"
        : /balm|powder|cream/i.test(item.description.split(".")[0])
          ? "jar"
          : item.category === "Skincare"
            ? "pump"
            : "bottle";
      return {
        ...item,
        shape,
        color:
          item.category === "Makeup"
            ? "#c78d77"
            : item.category === "Skincare"
              ? "#eee1d6"
              : "#879a95",
        ...variantDetails(item, variant),
      };
    }),
  };
}
export function variantDetails(
  item: Pick<Product, "image">,
  variant: NonNullable<Product["variants"]>[number],
) {
  return {
    variantId: variant.id,
    price: Number(variant.price),
    size: optionName(variant.title),
    image: variant.image ?? item.image,
  };
}
export function optionName(title: string) {
  return title === "Default Title"
    ? "Standard"
    : title.split("|").pop()!.trim();
}
export function collection(store: Storefront, section?: Section) {
  if (!section) return store.products;
  if (section === "Featured" && store.campaign)
    return store.products.filter((p) => p.featured);
  if (section === "Featured")
    return originals.flatMap(
      (id) => store.products.find((p) => p.id === id) ?? [],
    );
  return store.products.filter((p) => p.category === section);
}

// Keep category search inclusive while placing campaign items only on the special table.
export function displayStock(store: Storefront, section: Section) {
  const items = collection(store, section);
  if (section !== "Featured") return items.filter((p) => !p.featured);
  if (store.campaign) return items;
  return items.map((p, i) => ({
    ...p,
    side: i < 2 ? ("front" as const) : ("back" as const),
    column: i % 2 === 0 ? 2 : 4,
    facings: 3,
  }));
}

// Resolve shared IDs against this store so a stale option never opens a different one.
export function viewedProduct(store: Storefront, viewing: Viewing) {
  if (!viewing) return;
  const item = store.products.find((p) => p.id === viewing.productId);
  if (!item || viewing.variantId === undefined) return item;
  const variant = item.variants?.find((v) => v.id === viewing.variantId);
  if (variant) return { ...item, ...variantDetails(item, variant) };
}
