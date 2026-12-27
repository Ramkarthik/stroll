import assert from "node:assert/strict";
import test from "node:test";
import worker from "../public/_worker.js";

const origin = "https://example.org";
const env = {
  STROLL_PASSWORD: "test password",
  ASSETS: { fetch: () => new Response("private store") },
};
function enter(password, url = origin + "/?store=interlude") {
  const body = new URLSearchParams({ password });
  return worker.fetch(
    new Request(url, {
      method: "POST",
      body,
      headers: {
        Origin: origin,
        "Content-Length": String(body.toString().length),
      },
    }),
    env,
  );
}

test("Pages denies direct access to HTML and assets and fails closed without a secret", async () => {
  for (const path of [
    "/",
    "/?studio",
    "/assets/index.js",
    "/finishes/studio.hdr",
  ]) {
    const request = new Request(origin + path);
    assert.equal((await worker.fetch(request, env)).status, 401);
    assert.equal((await worker.fetch(request, {})).status, 503);
  }
  assert.equal((await enter("wrong")).status, 403);
  assert.equal(
    (await enter(env.STROLL_PASSWORD, "https://another.example/")).status,
    403,
  );
});

test("Pages preserves deep links and checks the signed session for every asset", async () => {
  const login = await enter(env.STROLL_PASSWORD);
  assert.equal(login.status, 303);
  assert.equal(login.headers.get("Location"), origin + "/?store=interlude");
  const cookie = login.headers.get("Set-Cookie");
  assert.match(cookie, /Secure; HttpOnly; SameSite=Lax/);
  const session = cookie.split(";")[0];
  const read = (Cookie, config = env) =>
    worker.fetch(
      new Request(origin + "/image.jpg", { headers: { Cookie } }),
      config,
    );
  const response = await read(session);
  assert.equal(await response.text(), "private store");
  assert.match(response.headers.get("Cache-Control"), /no-store/);
  assert.equal(
    (await read(session.replace(/=\d+\./, "=9999999999999."))).status,
    401,
  );
  assert.equal(
    (await read(session, { ...env, STROLL_PASSWORD: "rotated" })).status,
    401,
  );
});
