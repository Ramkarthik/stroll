import { v } from "convex/values";
import { internal } from "./_generated/api";
import {
  internalAction,
  internalMutation,
  internalQuery,
  type MutationCtx,
} from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { domain, searchable } from "./osmosis";
import { dimensions, embed, embeddingModel } from "./models";

export async function invalidate(ctx: MutationCtx, productId: Id<"products">) {
  const prior = await ctx.db
    .query("productEmbeddings")
    .withIndex("by_product", (q) => q.eq("productId", productId))
    .unique();
  if (prior) await ctx.db.delete("productEmbeddings", prior._id);
}

export const pending = internalQuery({
  args: {},
  handler: async (ctx) => {
    const store = await ctx.db
      .query("stores")
      .withIndex("by_domain", (q) => q.eq("shopDomain", domain))
      .unique();
    if (!store?.lastSuccessfulSyncAt) return [];
    const products = await ctx.db
      .query("products")
      .withIndex("by_category", (q) => q.eq("storeId", store._id))
      .take(30);
    const rows = await Promise.all(
      products.map(async (p) => {
        const existing = await ctx.db
          .query("productEmbeddings")
          .withIndex("by_product", (q) => q.eq("productId", p._id))
          .unique();
        if (
          existing?.model === embeddingModel &&
          existing.vector.length === dimensions
        )
          return null;
        return { productId: p._id, text: searchable(p) };
      }),
    );
    return rows.filter((row) => row !== null);
  },
});

export const save = internalMutation({
  args: {
    rows: v.array(
      v.object({
        productId: v.id("products"),
        text: v.string(),
        vector: v.array(v.float64()),
      }),
    ),
  },
  handler: async (ctx, { rows }) => {
    let saved = 0;
    for (const { productId, text, vector } of rows) {
      const p = await ctx.db.get("products", productId);
      // A catalog refresh may have replaced the product during the network call.
      if (!p || searchable(p) !== text) continue;
      if (vector.length !== dimensions || !vector.every(Number.isFinite))
        throw Error("Invalid embedding");
      await invalidate(ctx, productId);
      await ctx.db.insert("productEmbeddings", {
        productId,
        storeId: p.storeId,
        vector,
        model: embeddingModel,
      });
      saved++;
    }
    return saved;
  },
});

export const indexProducts = internalAction({
  args: {},
  handler: async (ctx): Promise<{ indexed: number }> => {
    const rows: { productId: Id<"products">; text: string }[] =
      await ctx.runQuery(internal.ai.pending, {});
    if (!rows.length) return { indexed: 0 };
    const vectors = await embed(rows.map((p) => p.text));
    const indexed = await ctx.runMutation(internal.ai.save, {
      rows: rows.map((row, i) => ({ ...row, vector: vectors[i] })),
    });
    return { indexed };
  },
});
