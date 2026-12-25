import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const category = v.union(
  v.literal("Skincare"),
  v.literal("Wellness"),
  v.literal("Makeup"),
);
const storeId = v.id("stores");
const productId = v.id("products");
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
export const productFields = {
  shopifyProductId: v.string(),
  category,
  title: v.string(),
  description: v.string(),
};
export const sampleProduct = v.object({
  ...productFields,
  gallery: v.array(
    v.object({ ...imageFields, shopifyImageId: v.string(), alt: v.string() }),
  ),
  variants: v.array(v.object({ ...variantFields, sourceUrl: v.string() })),
});

export default defineSchema({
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
