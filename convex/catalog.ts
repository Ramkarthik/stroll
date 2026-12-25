import { v } from "convex/values";
import { internal } from "./_generated/api";
import { invalidate } from "./ai";
import {
  env,
  internalMutation,
  query,
  type QueryCtx,
} from "./_generated/server";
import {
  arrange,
  categories,
  checkSample,
  domain,
  pageFacts,
  perSide,
  searchable,
} from "./osmosis";
import { sampleProduct } from "./schema";
import type { Id } from "./_generated/dataModel";

async function snapshot(ctx: QueryCtx, storeId: Id<"stores">) {
  const [products, variants, placements] = await Promise.all([
    ctx.db
      .query("products")
      .withIndex("by_shopify", (q) => q.eq("storeId", storeId))
      .take(31),
    ctx.db
      .query("variants")
      .withIndex("by_shopify", (q) => q.eq("storeId", storeId))
      .take(301),
    ctx.db
      .query("placements")
      .withIndex("by_fixture", (q) => q.eq("storeId", storeId))
      .take(31),
  ]);
  if (products.length > 30 || variants.length > 300 || placements.length > 30)
    throw Error("Unexpected catalog size");
  return { products, variants, placements };
}

// Publish the complete sample in one transaction. A failed import cannot
// expose partial shelves or remove the last good catalog.
export const publish = internalMutation({
  args: { storeId: v.id("stores"), products: v.array(sampleProduct) },
  handler: async (ctx, { storeId, products }) => {
    checkSample(products);
    if (products.flatMap((p) => p.variants).length > 300)
      throw Error("Too many variants");
    const previous = await snapshot(ctx, storeId);
    const images = new Map<string, Id<"images">>();
    for (const url of new Set(
      products.flatMap((p) => p.gallery.map((i) => i.sourceUrl)),
    )) {
      const image = await ctx.db
        .query("images")
        .withIndex("by_source", (q) =>
          q.eq("storeId", storeId).eq("sourceUrl", url),
        )
        .unique();
      if (!image) throw Error("Image missing");
      images.set(url, image._id);
    }
    const oldProducts = new Map(
      previous.products.map((p) => [p.shopifyProductId, p]),
    );
    const oldVariants = new Map(
      previous.variants.map((v) => [v.shopifyVariantId, v]),
    );
    const oldPlacements = new Map(
      previous.placements.map((p) => [p.productId, p]),
    );
    for (const category of categories) {
      const group = products.filter((p) => p.category === category);
      const occupied = new Map<string, number>();
      for (const p of group) {
        const old = oldProducts.get(p.shopifyProductId);
        const place = old && oldPlacements.get(old._id);
        if (place?.fixtureKey === category)
          occupied.set(
            p.shopifyProductId,
            place.startColumn - 1 + (place.side === "back" ? perSide : 0),
          );
      }
      const slots = arrange(
        group.map((p) => p.shopifyProductId),
        occupied,
      );
      for (const { variants, gallery, ...p } of group) {
        const doc = {
          storeId,
          ...p,
          gallery: gallery.map((i) => ({
            imageId: images.get(i.sourceUrl)!,
            shopifyImageId: i.shopifyImageId,
            alt: i.alt || p.title,
          })),
        };
        const old = oldProducts.get(p.shopifyProductId);
        const productId = old?._id ?? (await ctx.db.insert("products", doc));
        if (old) {
          if (searchable(old) !== searchable(doc))
            await invalidate(ctx, productId);
          await ctx.db.replace("products", productId, doc);
        }
        oldProducts.delete(p.shopifyProductId);
        for (const { sourceUrl, ...variant } of variants) {
          const fields = {
            storeId,
            productId,
            ...variant,
            currencyCode: "USD" as const,
            imageId: images.get(sourceUrl)!,
          };
          const saved = oldVariants.get(variant.shopifyVariantId);
          if (saved) await ctx.db.replace("variants", saved._id, fields);
          else await ctx.db.insert("variants", fields);
          oldVariants.delete(variant.shopifyVariantId);
        }
        const slot = slots.get(p.shopifyProductId)!;
        const side = slot < perSide ? ("front" as const) : ("back" as const);
        const placement = {
          storeId,
          productId,
          fixtureKey: category,
          side,
          shelf: 1,
          startColumn: (slot % perSide) + 1,
          facings: 3,
          depth: 1,
        };
        const prior = oldPlacements.get(productId);
        if (prior) await ctx.db.replace("placements", prior._id, placement);
        else await ctx.db.insert("placements", placement);
        oldPlacements.delete(productId);
      }
    }
    for (const p of oldPlacements.values())
      await ctx.db.delete("placements", p._id);
    for (const v of oldVariants.values())
      await ctx.db.delete("variants", v._id);
    for (const p of oldProducts.values()) {
      await invalidate(ctx, p._id);
      await ctx.db.delete("products", p._id);
    }
    if (env.OPENAI_API_KEY)
      await ctx.scheduler.runAfter(0, internal.ai.indexProducts, {});
    await ctx.db.patch("stores", storeId, { lastSuccessfulSyncAt: Date.now() });
  },
});

export const storefront = query({
  args: {},
  handler: async (ctx) => {
    const store = await ctx.db
      .query("stores")
      .withIndex("by_domain", (q) => q.eq("shopDomain", domain))
      .unique();
    if (!store?.lastSuccessfulSyncAt) return null;
    const { products, variants, placements } = await snapshot(ctx, store._id);
    const urls = new Map<Id<"images">, string | null>();
    const ids = new Set(
      products.flatMap((p) => p.gallery.map((i) => i.imageId)),
    );
    await Promise.all(
      [...ids].map(async (id) => {
        const img = await ctx.db.get("images", id);
        if (img?.storeId === store._id)
          urls.set(id, await ctx.storage.getUrl(img.storageId));
      }),
    );
    return {
      name: store.name,
      cartEndpoint: store.cartEndpoint,
      sections: store.sections,
      products: placements.map((place) => {
        const p = products.find((p) => p._id === place.productId)!;
        return {
          id: p.shopifyProductId,
          name: p.title,
          category: p.category,
          description: p.description,
          info: pageFacts(p.info),
          image: urls.get(p.gallery[0].imageId) ?? null,
          side: place.side,
          column: place.startColumn,
          facings: place.facings,
          variants: variants
            .filter((v) => v.productId === p._id)
            .map((v) => ({
              id: v.shopifyVariantId,
              title: v.title,
              price: v.amount,
              available: v.availableForSale,
              image: urls.get(v.imageId) ?? null,
            })),
        };
      }),
    };
  },
});
