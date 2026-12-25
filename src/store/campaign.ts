import sample from "./osmosis-sample.json" with { type: "json" };
import kits from "./holiday.json" with { type: "json" };
import { fromConvex, variantDetails, type Storefront } from "./catalog.ts";
import type { Feed, Product } from "./layout.ts";

export const holiday = {
  slug: "holistic-holiday-collection",
  title: "Holistic Holiday Collection",
  banner: "/holiday/banner.jpg",
  accent: "#004637",
  trim: "#bd7953",
  ids: kits.map((p) => p.id),
};
export type Campaign = Omit<typeof holiday, "banner"> & { banner?: string };
export const osmosis = fromConvex({
  name: "Osmosis Beauty",
  cartEndpoint: "https://osmosisbeauty.com/buy",
  sections: ["Skincare", "Wellness", "Makeup"],
  products: sample as Feed["products"],
});
export function inventory(base: Storefront): Product[] {
  const gifts = kits.map((item) => ({
    ...item,
    shape: "bottle",
    color: holiday.accent,
    ...variantDetails(item, item.variants[0]),
  }));
  // Prefer synced prices and availability when a kit is also in the regular store.
  return [
    ...new Map([...gifts, ...base.products].map((p) => [p.id, p])).values(),
  ];
}
export const bannerPattern =
  /^(?:https:\/\/(?:osmosisbeauty\.com\/cdn|cdn\.shopify\.com))?\/(?!\/)(?:[\w.?&=%]|\/|-)+$/;
export function readCampaign(params: URLSearchParams): Campaign | undefined {
  const slug = params.get("campaign");
  if (slug === holiday.slug) return holiday;
  if (slug !== "custom") return;
  const title = params.get("title")?.trim().slice(0, 60);
  const ids = [...new Set(params.getAll("item"))];
  if (!title || !ids.length) return;
  const color = (key: "accent" | "trim") => {
    const value = params.get(key);
    return value && /^#[a-f\d]{6}$/i.test(value) ? value : holiday[key];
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
  const catalog = new Map(inventory(base).map((p) => [p.id, p]));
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
    // The full-catalog advisor has no knowledge of campaign placements.
    askAdvisor: undefined,
  };
}
