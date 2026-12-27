// Cloudflare Pages advanced mode. No request reaches ASSETS before login.
const encoder = new TextEncoder();
const lifetime = 86400;
const cookie = "__Host-stroll";
const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
};

function login(error = false) {
  return new Response(
    `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Stroll · Private preview</title>
<style>
*{box-sizing:border-box}
body{margin:0;display:grid;place-items:center;min-height:100svh;background:#f6f1e7;color:#3c3026;font:16px system-ui}
main{width:min(88vw,22rem)}
small{letter-spacing:.18em;text-transform:uppercase;font-size:11px}
h1{font:normal 64px Georgia;margin:12px 0 32px;letter-spacing:-3px}
input,button{display:block;width:100%;font:inherit;padding:14px;border-radius:8px}
input{margin:8px 0 16px;border:1px solid #958570;background:#fffcf7}
button{background:#542834;color:white;border:none;cursor:pointer}
p{color:#922f2f}
</style></head><body><main><small>Private preview</small><h1>Stroll</h1>
<form method="post"><label>Preview password<input type="password" name="password" autocomplete="current-password" required maxlength="128"></label>
${error ? '<p role="alert">Incorrect password. Try again.</p>' : ""}
<button>Enter store</button></form></main></body></html>`,
    {
      status: error ? 403 : 401,
      headers: {
        ...privateHeaders,
        "Content-Type": "text/html; charset=utf-8",
        "Content-Security-Policy":
          "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
      },
    },
  );
}

export default {
  async fetch(request, env) {
    if (!env.STROLL_PASSWORD)
      return new Response("Preview unavailable", {
        status: 503,
        headers: privateHeaders,
      });
    const url = new URL(request.url);
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(env.STROLL_PASSWORD),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign", "verify"],
    );
    const message = (expiry) => encoder.encode(url.host + "/" + expiry);
    if (request.method === "POST") {
      if (
        request.headers.get("Origin") !== url.origin ||
        !request.headers
          .get("Content-Type")
          ?.startsWith("application/x-www-form-urlencoded") ||
        !(Number(request.headers.get("Content-Length") ?? Infinity) <= 1024)
      )
        return login(true);
      const password = new URLSearchParams(await request.text()).get(
        "password",
      );
      if (password !== env.STROLL_PASSWORD) return login(true);
      const expiry = Date.now() + lifetime * 1000;
      const signature = await crypto.subtle.sign("HMAC", key, message(expiry));
      const value =
        expiry + "." + btoa(String.fromCharCode(...new Uint8Array(signature)));
      return new Response(null, {
        status: 303,
        headers: {
          ...privateHeaders,
          Location: url.href,
          "Set-Cookie": `${cookie}=${value}; Max-Age=${lifetime}; Path=/; Secure; HttpOnly; SameSite=Lax`,
        },
      });
    }
    const session = request.headers
      .get("Cookie")
      ?.match(/(?:^|;\s*)__Host-stroll=(\d{13})\.([A-Za-z0-9+/]{43}=)(?:;|$)/);
    if (
      !session ||
      Number(session[1]) <= Date.now() ||
      !(await crypto.subtle.verify(
        "HMAC",
        key,
        Uint8Array.from(atob(session[2]), (c) => c.charCodeAt(0)),
        message(session[1]),
      ))
    )
      return login();
    const asset = await env.ASSETS.fetch(request);
    const response = new Response(asset.body, asset);
    for (const [name, value] of Object.entries(privateHeaders))
      response.headers.set(name, value);
    return response;
  },
};
