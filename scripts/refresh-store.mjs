import { writeFile } from "node:fs/promises";
import { parse } from "parse5";

const origin = "https://little-interlude-11689b2c.liquid.mock.shop";
async function download(url) {
  const response = await fetch(url);
  if (!response.ok) throw Error(url + " " + response.status);
  return response;
}
async function page(path) {
  return (await download(origin + path)).text();
}
function handles(html) {
  return new Set(
    Array.from(html.matchAll(/href="\/products\/([a-z0-9-]+)/g), (m) => m[1]),
  );
}
const skin = handles(await page("/collections/skin-and-body-care"));
const originals = handles(await page("/collections/sheer-radiance-originals"));
const all = new Set();
for (let i = 1; i <= 10; i++) {
  const html = await page("/collections/all" + (i === 1 ? "" : "?page=" + i));
  for (const handle of handles(html)) all.add(handle);
  if (!html.includes("/collections/all?page=" + (i + 1))) break;
}
if (all.size !== 28 || originals.size !== 4 || skin.size !== 9)
  throw Error("Review changed collections before refreshing");

async function product(handle) {
  const html = await page("/products/" + handle);
  const doc = parse(html);
  const head = doc.childNodes
    .find((e) => e.tagName === "html")
    .childNodes.find((e) => e.tagName === "head");
  const script = head.childNodes.find(
    (e) =>
      e.tagName === "script" &&
      e.attrs.some((a) => a.value === "application/ld+json"),
  );
  const data = JSON.parse(script.childNodes[0].value);
  const id = Number(html.match(/data-product-id="(\d+)"/)[1]);
  if (
    data.brand.name !== "Little Interlude" ||
    data.url !== origin + "/products/" + handle ||
    !id
  )
    throw Error(handle);
  const offers = data.hasVariant ?? [data];
  const url = new URL(offers[0].image);
  if (
    url.origin !== "https://little-interlude-11689b2c.mock.shop" ||
    offers.some((v) => v.image !== offers[0].image)
  )
    throw Error("Review image source for " + handle);
  url.searchParams.set("width", "512");
  const image = await download(url.href);
  const bytes = Buffer.from(await image.arrayBuffer());
  if (!image.headers.get("content-type")?.startsWith("image/"))
    throw Error(handle);
  await writeFile("public/interlude/" + id + ".jpg", bytes);
  const category = skin.has(handle)
    ? "Skincare"
    : /hair|shampoo|clip|scrunchie/i.test(data.category)
      ? "Haircare"
      : "Makeup";
  return {
    id,
    handle,
    category,
    featured: originals.has(handle),
    title: data.name,
    description: data.category + ". " + data.description,
    images: [
      {
        id,
        src: url.href,
        width: 512,
        height: Math.round(
          (512 * Number(html.match(/og:image:height" content="(\d+)/)[1])) /
            Number(html.match(/og:image:width" content="(\d+)/)[1]),
        ),
        alt: data.name,
      },
    ],
    variants: offers.map((v) => {
      const offer = v.offers;
      if (offer.priceCurrency !== "USD") throw Error("Expected USD");
      return {
        id: Number(new URL(offer.url).searchParams.get("variant")),
        title:
          v.name === data.name
            ? "Default Title"
            : v.name.slice(data.name.length + 3),
        price: offer.price,
        available: offer.availability.endsWith("/InStock"),
      };
    }),
  };
}
const products = [];
const queue = [...all];
while (queue.length)
  products.push(...(await Promise.all(queue.splice(0, 4).map(product))));
await writeFile(
  "convex/interlude.json",
  JSON.stringify(products, null, 2) + "\n",
);
