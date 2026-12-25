import { sections, type Product, type Section, type Feed } from "./layout.ts";
import sample from "../catalog.json" with { type: "json" };
import type { Guidance, Question } from "../../convex/lib/shopping.ts";

import type { Campaign } from "./campaign.ts";

export type Storefront = {
  campaign?: Campaign;
  name: string;
  brand: string;
  cartEndpoint?: string;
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
  const names: Section[] = ["Skincare", "Wellness", "Makeup", "Featured"];
  return {
    name: feed.name,
    brand: "OSMOSIS",
    cartEndpoint: feed.cartEndpoint,
    fixtures: sections.map((s, i) => ({ ...s, name: names[i] })),
    categories: feed.sections,
    products: feed.products.map((item) => {
      const variant =
        item.variants.find((v) => v.available) ?? item.variants[0];
      const shape = /lip/i.test(item.name)
        ? "lip"
        : /quad|quench|enrich|hydrate/i.test(item.name)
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
    return store.products
      .filter(
        (p) =>
          p.side === "front" &&
          (p.column === 1 || (p.category === "Skincare" && p.column === 2)),
      )
      .slice(0, 4);
  return store.products.filter((p) => p.category === section);
}

// Keep category search inclusive while placing campaign items only on the special table.
export function displayStock(store: Storefront, section: Section) {
  const items = collection(store, section);
  return section === "Featured" ? items : items.filter((p) => !p.featured);
}
