import assert from "node:assert/strict";
import test from "node:test";
import { usesInterlude, visitUrl } from "../src/store/storeUrl.ts";

const root = "https://earnest-goose-601.convex.site/";
const room = "01234567-89ab-cdef-0123-456789abcdef";

test("Stillweather invites open and reload in Stillweather", () => {
  for (const query of ["", "?store=stillweather"]) {
    const link = visitUrl(root + query, room);
    assert.equal(link.href, root + "?store=stillweather#visit=" + room);
    assert.equal(usesInterlude(link), false);
    assert.equal(visitUrl(link.href, room).href, link.href);
  }
});

test("existing Interlude and campaign invites keep their storefront", () => {
  for (const query of [
    "",
    "?store=interlude",
    "?campaign=sheer-radiance-originals",
  ]) {
    const link = new URL(root + query + "#visit=" + room);
    assert.equal(usesInterlude(link), true);
    assert.equal(visitUrl(link.href, room).href, link.href);
  }
});
