import test from "node:test";
import assert from "node:assert/strict";
import {
  campaignStore,
  radiance,
  interlude,
  readCampaign,
} from "../src/store/campaign.ts";
import { collection, displayStock } from "../src/store/catalog.ts";
import { reviewCart } from "../src/store/cart.ts";
import { existsSync } from "node:fs";

test("Sheer Radiance features the four originals on the same floor", () => {
  const shop = campaignStore(
    interlude,
    readCampaign(new URLSearchParams("campaign=" + radiance.slug)),
  );
  assert.equal(shop.fixtures, interlude.fixtures);
  assert.equal(interlude.products.length, 28);
  assert.equal(shop.products.length, 28);
  const featured = collection(shop, "Featured");
  assert.deepEqual(
    featured.map((p) => p.id),
    radiance.ids,
  );
  assert.equal(new Set(shop.products.map((p) => p.id)).size, 28);
  assert.equal(new Set(featured.map((p) => p.side + ":" + p.column)).size, 4);
  for (const category of shop.categories) {
    assert.deepEqual(
      displayStock(shop, category),
      collection(interlude, category).filter(
        (p) => !radiance.ids.includes(p.id),
      ),
    );
  }

  for (const p of featured) {
    if (p.image.startsWith("/")) assert.ok(existsSync("public" + p.image));
    assert.ok(collection(shop, p.category).includes(p));
    const cart = reviewCart(shop, [
      { shopifyProductId: p.id, shopifyVariantId: p.variantId, quantity: 1 },
    ]);
    assert.ok(cart.valid);
    assert.equal(cart.total, p.price);
  }
});
test("custom store adds a single feature to the regular assortment and supports an empty banner slot", () => {
  const params = new URLSearchParams({
    campaign: "custom",
    title: "Gifts",
    accent: "#990033",
    item: radiance.ids[0],
  });
  params.append("item", radiance.ids[0]);
  params.append("item", "missing");
  const shop = campaignStore(interlude, readCampaign(params));
  assert.equal(shop.products.length, 28);
  assert.deepEqual(
    collection(shop, "Featured").map((p) => p.id),
    [radiance.ids[0]],
  );
  assert.deepEqual(shop.categories, interlude.categories);
  assert.equal(shop.campaign.banner, undefined);
  assert.equal(shop.campaign.accent, "#990033");
  assert.equal(collection(shop, "Makeup").length, 15);
  assert.equal(readCampaign(new URLSearchParams()), undefined);
});

test("studio and campaign links accept the same banner paths", async () => {
  const { bannerPattern } = await import("../src/store/campaign.ts");
  const input = new RegExp(bannerPattern.source, "v");
  for (const path of [
    "/banner.jpg",

    "https://cdn.shopify.com/s/files/example.jpg",
  ]) {
    assert.ok(input.test(path));
    assert.ok(bannerPattern.test(path));
  }
  assert.equal(input.test("//example.org/banner.jpg"), false);
});

test("the default featured display has both aisles populated and distinct tap targets", () => {
  const items = displayStock(interlude, "Featured");
  assert.deepEqual(
    items.map((p) => p.id),
    radiance.ids,
  );
  for (const side of ["front", "back"]) {
    const row = items.filter((p) => p.side === side);
    assert.equal(row.length, 2);
    assert.ok(Math.abs(row[0].column - row[1].column) * 0.55 > 1);
  }
});

test("campaign AI knows where to send shoppers for featured products", async () => {
  const { assist, greet } = await import("../src/store/advisor.ts");
  const { prompt } = await import("../convex/lib/shopping.ts");
  const product = interlude.products.find((p) => p.id === radiance.ids[0]);
  let request;
  const store = campaignStore(
    {
      ...interlude,
      askAdvisor: async (input) => {
        request = input;
        return {
          productId: product.id,
          variantId: product.variantId,
          text: "At the Featured table.",
        };
      },
    },
    radiance,
  );
  const result = await assist(
    "Where is " + product.name + "?",
    "Kenji",
    greet("Kenji", undefined, store),
    store,
  );
  assert.deepEqual(request.featuredIds, radiance.ids);
  assert.equal(result.section, "Featured");
  assert.equal(
    prompt(request, [{ ...product, preferred: product.variants[0] }]).options[0]
      .display,
    "Featured",
  );
});
