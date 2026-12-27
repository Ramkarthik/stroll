import { stillweatherCatalog, stillweatherDomain } from "./lib/stillweather";
import { v } from "convex/values";
import {
  action,
  env,
  internalMutation,
  internalQuery,
} from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { domain, pageFacts } from "./shop";
import { embed, generate } from "./models";
import { audioService } from "./schema";
import {
  candidates,
  guard,
  instructions,
  prompt,
  validatedReply,
  ReplyError,
  roles,
  searchText,
  validateQuestion,
  type CatalogItem,
  type Guidance,
} from "./lib/shopping";

// Guest access shares a spend ceiling. Only counters persist.
export const reserve = internalMutation({
  args: { service: audioService, store: v.optional(v.literal("stillweather")) },
  handler: async (ctx, { service, store: catalog }) => {
    const shopDomain = catalog ? stillweatherDomain : domain;
    const store = await ctx.db
      .query("stores")
      .withIndex("by_domain", (q) => q.eq("shopDomain", shopDomain))
      .unique();
    // The bundled catalog has no sync job. Allocate its own usage counters on first use.
    if (!catalog && !store?.lastSuccessfulSyncAt) return null;
    const storeId =
      store?._id ??
      (await ctx.db.insert("stores", {
        shopDomain,
        name: "Stillweather",
        cartEndpoint: "https://" + shopDomain + "/",
        sections: ["Skincare"],
        templateKey: "stillweather",
      }));
    const old = await ctx.db
      .query("advisorUsage")
      .withIndex("by_store_service", (q) =>
        q.eq("storeId", storeId).eq("service", service),
      )
      .unique();
    const minute = Math.floor(Date.now() / 60000),
      day = Math.floor(minute / 1440);
    const minuteCount = old?.minute === minute ? old.minuteCount + 1 : 1;
    const dayCount = old?.day === day ? old.dayCount + 1 : 1;
    if (minuteCount > 20 || dayCount > 300) return null;
    const usage = { storeId, service, minute, minuteCount, day, dayCount };
    if (old) await ctx.db.replace("advisorUsage", old._id, usage);
    else await ctx.db.insert("advisorUsage", usage);
    return storeId;
  },
});

export const products = internalQuery({
  args: {
    storeId: v.id("stores"),
    matches: v.array(v.id("productEmbeddings")),
  },
  handler: async (ctx, { storeId, matches }): Promise<CatalogItem[]> => {
    const rows = await Promise.all(
      matches.map(async (id) => {
        const match = await ctx.db.get("productEmbeddings", id);
        if (!match || match.storeId !== storeId) return null;
        const p = await ctx.db.get("products", match.productId);
        if (!p || p.storeId !== storeId) return null;
        const variants = await ctx.db
          .query("variants")
          .withIndex("by_product", (q) =>
            q.eq("storeId", storeId).eq("productId", p._id),
          )
          .take(30);
        return {
          id: p.shopifyProductId,
          name: p.title,
          category: p.category,
          description: p.description,
          info: pageFacts(p.info),
          variants: variants.map((v) => ({
            id: v.shopifyVariantId,
            title: v.title,
            amount: v.amount,
            available: v.availableForSale,
          })),
        };
      }),
    );
    return rows.filter((row) => row !== null);
  },
});

export const ask = action({
  args: {
    store: v.optional(v.literal("stillweather")),
    question: v.string(),
    voice: v.optional(v.boolean()),
    featuredIds: v.optional(v.array(v.string())),
    advisor: v.union(v.literal("Aisha"), v.literal("Kenji")),
    productId: v.optional(v.string()),
    variantId: v.optional(v.string()),
    previousQuestion: v.optional(v.string()),
    history: v.optional(
      v.array(
        v.object({
          question: v.optional(v.string()),
          reply: v.string(),
        }),
      ),
    ),
    concerns: v.optional(v.array(v.string())),
    routine: v.optional(
      v.array(
        v.object({
          productId: v.string(),
          variantId: v.optional(v.string()),
          role: v.union(...roles.map((role) => v.literal(role))),
        }),
      ),
    ),
  },
  handler: async (ctx, input): Promise<Guidance | null> => {
    if (!validateQuestion(input)) return null;
    const blocked = guard(input.question);
    if (blocked) return { text: blocked };
    if (!env.OPENAI_API_KEY) return null;
    const storeId: Id<"stores"> | null = await ctx.runMutation(
      internal.advisor.reserve,
      { store: input.store },
    );
    if (!storeId) return null;
    const started = Date.now();
    let stage = "embedding";
    try {
      let ranked: CatalogItem[];
      if (input.store) {
        ranked = stillweatherCatalog;
      } else {
        const [vector] = await embed([searchText(input)]);
        stage = "search";
        // Rank the full catalog so an exact name, budget, or selected product survives filtering.
        const hits = await ctx.vectorSearch("productEmbeddings", "by_vector", {
          vector,
          limit: 30,
          filter: (q) => q.eq("storeId", storeId),
        });
        if (!hits.length) return null;
        ranked = await ctx.runQuery(internal.advisor.products, {
          storeId,
          matches: hits.map((h) => h._id),
        });
      }
      const system = instructions(input.store);
      const options = candidates(input, ranked);
      if (!options.length)
        return {
          text: "I can’t find an available match. Would you like to try a different budget or collection?",
        };
      const context = prompt(input, options);
      return await validatedReply(
        options,
        input,
        async (reason) => {
          stage = "generation";
          const raw = await generate(
            reason
              ? system +
                  "\nThe last answer failed validation (" +
                  reason +
                  "). Use only numbered options and variants. Omit prices."
              : system,
            context,
            input.voice,
          );
          stage = "validation";
          return raw;
        },
        () => Date.now() - started < 12000,
      );
    } catch (error) {
      // Never log a shopper's question or provider payload.
      console.warn(
        "Advisor unavailable during " + stage,
        error instanceof ReplyError ? error.message : "",
      );
      return null;
    }
  },
});
