import test from "node:test";
import assert from "node:assert/strict";
import {
  campaignStore,
  holiday,
  osmosis,
  readCampaign,
} from "../src/store/campaign.ts";
import { collection, displayStock } from "../src/store/catalog.ts";
import { reviewCart } from "../src/store/cart.ts";
import { existsSync } from "node:fs";

test("holiday uses the Osmosis floor and checkout with all six kits", () => {
  const shop = campaignStore(
    osmosis,
    readCampaign(new URLSearchParams("campaign=" + holiday.slug)),
  );
  assert.equal(shop.fixtures, osmosis.fixtures);
  assert.equal(osmosis.products.length, 30);
  assert.equal(shop.products.length, 35);
  const featured = collection(shop, "Featured");
  assert.deepEqual(
    featured.map((p) => p.id),
    holiday.ids,
  );
  assert.equal(new Set(shop.products.map((p) => p.id)).size, 35);
  assert.equal(new Set(featured.map((p) => p.side + ":" + p.column)).size, 6);
  for (const category of shop.categories) {
    assert.deepEqual(
      displayStock(shop, category),
      collection(osmosis, category).filter((p) => !holiday.ids.includes(p.id)),
    );
  }
  assert.ok(existsSync("public" + shop.campaign.banner));
  for (const p of featured) {
    if (p.image.startsWith("/")) assert.ok(existsSync("public" + p.image));
    assert.ok(collection(shop, p.category).includes(p));
    const cart = reviewCart(shop, [
      { shopifyProductId: p.id, shopifyVariantId: p.variantId, quantity: 1 },
    ]);
    assert.equal(
      cart.url,
      "https://osmosisbeauty.com/buy/" + p.variantId + ":1?continue_to=/cart",
    );
  }
});
test("custom store adds a single feature to the regular assortment and supports an empty banner slot", () => {
  const params = new URLSearchParams({
    campaign: "custom",
    title: "Gifts",
    accent: "#990033",
    item: holiday.ids[0],
  });
  params.append("item", holiday.ids[0]);
  params.append("item", "missing");
  const shop = campaignStore(osmosis, readCampaign(params));
  assert.equal(shop.products.length, 31);
  assert.deepEqual(
    collection(shop, "Featured").map((p) => p.id),
    [holiday.ids[0]],
  );
  assert.deepEqual(shop.categories, osmosis.categories);
  assert.equal(shop.campaign.banner, undefined);
  assert.equal(shop.campaign.accent, "#990033");
  assert.deepEqual(collection(shop, "Makeup"), collection(osmosis, "Makeup"));
  assert.equal(readCampaign(new URLSearchParams()), undefined);
});

test("studio and campaign links accept the same banner paths", async () => {
  const { bannerPattern } = await import("../src/store/campaign.ts");
  const input = new RegExp(bannerPattern.source, "v");
  for (const path of [
    holiday.banner,
    "https://osmosisbeauty.com/cdn/shop/collections/holiday-2026.jpg?v=123&width=1900",
    "https://cdn.shopify.com/s/files/example.jpg",
  ]) {
    assert.ok(input.test(path));
    assert.ok(bannerPattern.test(path));
  }
  assert.equal(input.test("//example.org/banner.jpg"), false);
});
