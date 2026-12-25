import {
  categories,
  domain,
  inventory,
  name,
  originals,
  placement,
} from "../../convex/shop.ts";
import { fromConvex, type Storefront } from "./catalog.ts";
import type { Product } from "./layout.ts";

export type Campaign = {
  slug: string;
  title: string;
  banner?: string;
  accent: string;
  trim: string;
  ids: string[];
};
export const radiance: Campaign = {
  slug: "sheer-radiance-originals",
  title: "Sheer Radiance Originals",
  accent: "#854056",
  trim: "#bd7953",
  ids: originals,
};
const products = inventory();
export const interlude = fromConvex({
  name,
  sharedVisits: false,
  cartEndpoint: `https://${domain}/`,
  sections: [...categories],
  products: categories.flatMap((category) =>
    products
      .filter((p) => p.category === category)
      .map((p, i) => {
        const image = `/interlude/${p.shopifyProductId}.jpg`;
        return {
          id: p.shopifyProductId,
          name: p.title,
          description: p.description,
          category,
          info: undefined,
          image,
          ...placement(category, i),
          variants: p.variants.map((v) => ({
            id: v.shopifyVariantId,
            title: v.title,
            price: v.amount,
            available: v.availableForSale,
            image,
          })),
        };
      }),
  ),
});
export const bannerPattern =
  /^(?:https:\/\/cdn\.shopify\.com)?\/(?!\/)(?:[\w.?&=%]|\/|-)+$/;
export function readCampaign(params: URLSearchParams): Campaign | undefined {
  const slug = params.get("campaign");
  if (slug === radiance.slug) return radiance;
  if (slug !== "custom") return;
  const title = params.get("title")?.trim().slice(0, 60);
  const ids = [...new Set(params.getAll("item"))];
  if (!title || !ids.length) return;
  const color = (key: "accent" | "trim") => {
    const value = params.get(key);
    return value && /^#[a-f\d]{6}$/i.test(value) ? value : radiance[key];
  };
  const banner = params.get("banner")?.trim();
  return {
    slug,
    title,
    ids,
    accent: color("accent"),
    trim: color("trim"),
    banner: banner && bannerPattern.test(banner) ? banner : undefined,
  };
}
export function campaignStore(
  base: Storefront,
  campaign: Campaign,
): Storefront {
  const catalog = new Map(base.products.map((p) => [p.id, p]));
  const selected = campaign.ids.flatMap((id) => catalog.get(id) ?? []);
  const regular = base.products.filter((p) => !campaign.ids.includes(p.id));
  // Split the collection evenly between aisles, centering each row.
  const front = Math.ceil(selected.length / 2);
  const featured = selected.map((p, index): Product => {
    const near = index < front;
    const count = near ? front : selected.length - front;
    const position = near ? index : index - front;
    return {
      ...p,
      featured: true,
      side: near ? "front" : "back",
      column: 3 + ((position - (count - 1) / 2) * 5) / count,
      facings: 3,
    };
  });
  return {
    ...base,
    campaign,
    products: [...featured, ...regular],
  };
}
