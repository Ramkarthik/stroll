import assert from "node:assert/strict";
import test from "node:test";
import worker from "../public/_worker.js";

test("Pages serves stores, invite links and assets without a session", async () => {
  for (const path of [
    "/",
    "/?store=stillweather#visit=01234567-89ab-cdef-0123-456789abcdef",
    "/?store=interlude",
    "/?studio",
    "/assets/index.js",
    "/finishes/studio.hdr",
  ]) {
    const request = new Request("https://example.org" + path);
    const response = await worker.fetch(request, {
      ASSETS: { fetch: (req) => new Response(req.url) },
    });
    assert.equal(response.status, 200);
    assert.equal(await response.text(), request.url);
    assert.equal(response.headers.has("Set-Cookie"), false);
    assert.equal(response.headers.get("X-Robots-Tag"), "noindex, nofollow");
  }
});
