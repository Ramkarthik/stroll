import { v } from "convex/values";
import { internalAction, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import {
  categories,
  checkSample,
  domain,
  limit,
  productUrl,
  selectProducts,
  type Sample,
} from "./osmosis";
import { imageFields } from "./schema";
import { readProductPage } from "./lib/productPage";
import type { Id } from "./_generated/dataModel";

export const prepare = internalMutation({
  args: {},
  handler: async (ctx) => {
    const store = await ctx.db
      .query("stores")
      .withIndex("by_domain", (q) => q.eq("shopDomain", domain))
      .unique();
    const storeId =
      store?._id ??
      (await ctx.db.insert("stores", {
        name: "Osmosis Beauty",
        shopDomain: domain,
        cartEndpoint: "https://osmosisbeauty.com/buy",
        sections: [...categories],
        templateKey: "boutique-v1",
      }));
    const images = await ctx.db
      .query("images")
      .withIndex("by_source", (q) => q.eq("storeId", storeId))
      .take(500);
    return { storeId, cached: images.map((i) => i.sourceUrl) };
  },
});

export const recordImage = internalMutation({
  args: {
    storeId: v.id("stores"),
    ...imageFields,
    storageId: v.id("_storage"),
    contentType: v.string(),
    bytes: v.number(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("images")
      .withIndex("by_source", (q) =>
        q.eq("storeId", args.storeId).eq("sourceUrl", args.sourceUrl),
      )
      .unique();
    if (existing) await ctx.storage.delete(args.storageId);
    else await ctx.db.insert("images", args);
  },
});

async function download(url: string) {
  const res = await fetch(url, { redirect: "error" });
  if (!res.ok)
    throw Error(
      `Osmosis returned HTTP ${res.status} for ${new URL(url).pathname}`,
    );
  return res;
}

export const sync = internalAction({
  args: {},
  handler: async (
    ctx,
  ): Promise<{
    products: number;
    variants: number;
    downloaded: number;
    reused: number;
    sections: Record<string, number>;
    unverifiedLabels: string[];
  }> => {
    const products: Sample = [];
    const pages = new Map<string, string>();
    for (const category of categories) {
      const response = await download(
        `https://${domain}/collections/${category.toLowerCase()}/products.json?limit=${limit}`,
      );
      const body = await response.json();
      const selected = selectProducts(category, body.products);
      selected.forEach((p, i) =>
        pages.set(p.shopifyProductId, productUrl(body.products[i].handle)),
      );
      products.push(...selected);
    }
    checkSample(products);
    // Finish and validate all product pages before publishing any catalog changes.
    for (let offset = 0; offset < products.length; offset += 3) {
      await Promise.all(
        products.slice(offset, offset + 3).map(async (p) => {
          const url = pages.get(p.shopifyProductId)!;
          const response = await download(url);
          p.info = readProductPage(
            await response.text(),
            p.shopifyProductId,
            url,
          );
        }),
      );
    }
    const sections = products.map((p) => p.info!);
    const { storeId, cached }: { storeId: Id<"stores">; cached: string[] } =
      await ctx.runMutation(internal.importer.prepare, {});
    const sources = new Map(
      products.flatMap((p) =>
        p.gallery.map((image) => [image.sourceUrl, image] as const),
      ),
    );
    const missing = [...sources.values()].filter(
      (i) => !cached.includes(i.sourceUrl),
    );
    // Small batches keep peak memory and concurrent CDN requests low.
    for (let offset = 0; offset < missing.length; offset += 3) {
      await Promise.all(
        missing
          .slice(offset, offset + 3)
          .map(async ({ sourceUrl, width, height }) => {
            const response = await download(sourceUrl);
            const max = 5 * 1024 * 1024;
            if (Number(response.headers.get("content-length")) > max)
              throw Error("Image too large");
            const blob = await response.blob();
            if (
              !/^image\/(jpeg|png|webp|avif)$/.test(blob.type) ||
              !blob.size ||
              blob.size > max
            )
              throw Error(
                `Unexpected image: ${blob.type} (${blob.size} bytes)`,
              );
            const storageId = await ctx.storage.store(blob);
            await ctx.runMutation(internal.importer.recordImage, {
              storeId,
              sourceUrl,
              width,
              height,
              storageId,
              contentType: blob.type,
              bytes: blob.size,
            });
          }),
      );
    }
    await ctx.runMutation(internal.catalog.publish, { storeId, products });
    return {
      products: products.length,
      variants: products.flatMap((p) => p.variants).length,
      downloaded: missing.length,
      reused: sources.size - missing.length,
      sections: {
        details: sections.filter((s) => s.details).length,
        benefits: sections.filter((s) => s.benefits).length,
        faqProducts: sections.filter((s) => s.faqs.length).length,
        questions: sections.reduce((sum, s) => sum + s.faqs.length, 0),
        howToUse: sections.filter((s) => s.howToUse).length,
        results: sections.filter((s) => s.results).length,
        ingredients: sections.filter((s) => s.ingredients).length,
        labelImages: sections.filter((s) => s.ingredientsImage).length,
      },
      unverifiedLabels: sections
        .filter((s) => s.ingredientsImage && !s.ingredients)
        .map((s) => s.sourceUrl),
    };
  },
});
