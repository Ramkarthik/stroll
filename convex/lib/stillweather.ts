import products from "../../src/stillweather.json" with { type: "json" };
import type { CatalogItem } from "./shopping";

export const stillweatherDomain = "quickstart-429369cf.myshopify.com";
// A single skincare department spans four physical displays. Only send product
// facts to the model, never Shopify URLs or client-supplied catalog content.
export const stillweatherCatalog: CatalogItem[] = products.map((p) => ({
  id: p.id,
  name: p.name,
  category: "Skincare",
  display: p.category,
  description: p.description,
  info: { ...p.info, benefits: undefined, results: undefined },
  variants: p.variants.map((v) => ({
    id: v.id,
    title: v.title,
    amount: v.price,
    available: v.available,
  })),
}));
