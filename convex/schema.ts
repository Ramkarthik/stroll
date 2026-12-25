import { defineSchema, defineTable } from "convex/server";
import { v, type Infer } from "convex/values";

export const category = v.union(
  v.literal("Skincare"),
  v.literal("Haircare"),
  v.literal("Makeup"),
);
const storeId = v.id("stores");
const productId = v.id("products");
// Existing requests without a service are text advisor calls.
export const audioService = v.optional(
  v.union(v.literal("transcribe"), v.literal("synthesize")),
);
export const imageFields = {
  sourceUrl: v.string(),
  width: v.number(),
  height: v.number(),
};
export const variantFields = {
  shopifyVariantId: v.string(),
  title: v.string(),
  amount: v.string(),
  availableForSale: v.boolean(),
};
const pageImage = v.object({ url: v.string(), alt: v.string() });
const productInfo = v.object({
  sourceUrl: v.string(),
  details: v.optional(v.string()),
  benefits: v.optional(v.string()),
  faqs: v.array(v.object({ question: v.string(), answer: v.string() })),
  howToUse: v.optional(v.string()),
  results: v.optional(v.string()),
  resultsImage: v.optional(pageImage),
  ingredients: v.optional(v.string()),
  ingredientsImage: v.optional(pageImage),
});
export type ProductInfo = Infer<typeof productInfo>;

export const productFields = {
  shopifyProductId: v.string(),
  category,
  title: v.string(),
  description: v.string(),
  info: v.optional(productInfo),
};
export const sampleProduct = v.object({
  ...productFields,
  gallery: v.array(
    v.object({ ...imageFields, shopifyImageId: v.string(), alt: v.string() }),
  ),
  variants: v.array(v.object({ ...variantFields, sourceUrl: v.string() })),
});

export const viewing = v.union(
  v.null(),
  v.object({
    productId: v.string(),
    variantId: v.optional(v.string()),
  }),
);
export type Viewing = Infer<typeof viewing>;

export const pose = {
  x: v.number(),
  z: v.number(),
  facing: v.number(),
  avatar: v.union(
    v.literal("Male"),
    v.literal("Female"),
    v.literal("Prefer not to say"),
  ),
};
export default defineSchema({
  visitors: defineTable({
    room: v.string(),
    secret: v.string(),
    updated: v.number(),
    name: v.optional(v.string()),
    viewing: v.optional(viewing),
    slot: v.optional(v.number()),
    ...pose,
  }).index("by_room", ["room", "secret"]),
  stores: defineTable({
    shopDomain: v.string(),
    name: v.string(),
    cartEndpoint: v.string(),
    sections: v.array(category),
    templateKey: v.string(),
    lastSuccessfulSyncAt: v.optional(v.number()),
  }).index("by_domain", ["shopDomain"]),
  images: defineTable({
    storeId,
    ...imageFields,
    storageId: v.id("_storage"),
    contentType: v.string(),
    bytes: v.number(),
  }).index("by_source", ["storeId", "sourceUrl"]),
  products: defineTable({
    storeId,
    ...productFields,
    gallery: v.array(
      v.object({
        imageId: v.id("images"),
        shopifyImageId: v.string(),
        alt: v.string(),
      }),
    ),
  })
    .index("by_shopify", ["storeId", "shopifyProductId"])
    .index("by_category", ["storeId", "category"]),
  variants: defineTable({
    storeId,
    productId,
    ...variantFields,
    currencyCode: v.literal("USD"),
    imageId: v.id("images"),
  })
    .index("by_shopify", ["storeId", "shopifyVariantId"])
    .index("by_product", ["storeId", "productId"]),
  productEmbeddings: defineTable({
    storeId,
    productId,
    model: v.string(),
    vector: v.array(v.float64()),
  })
    .index("by_product", ["productId"])
    .vectorIndex("by_vector", {
      vectorField: "vector",
      dimensions: 512,
      filterFields: ["storeId"],
    }),
  advisorUsage: defineTable({
    storeId,
    service: audioService,
    minute: v.number(),
    minuteCount: v.number(),
    day: v.number(),
    dayCount: v.number(),
  }).index("by_store_service", ["storeId", "service"]),
  placements: defineTable({
    storeId,
    productId,
    fixtureKey: category,
    side: v.union(v.literal("front"), v.literal("back")),
    shelf: v.number(),
    startColumn: v.number(),
    facings: v.number(),
    depth: v.number(),
  })
    .index("by_fixture", [
      "storeId",
      "fixtureKey",
      "side",
      "shelf",
      "startColumn",
    ])
    .index("by_product", ["storeId", "productId"]),
});
