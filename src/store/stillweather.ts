import products from "../stillweather.json" with { type: "json" };
import { sections } from "./layout.ts";
import { variantDetails, type Storefront } from "./catalog.ts";

const photos = import.meta.glob<string>("../../Stillweather/images/*.jpg", {
  eager: true,
  import: "default",
});
const aisles = ["Cleanse", "Serums", "Moisturize", "Sun Care"] as const;
const colors = ["#e8dab8", "#abd8da", "#f2cdbb", "#f8d378"];
export const stillweather: Storefront = {
  name: "Stillweather",
  brand: "STILLWEATHER",
  currencySymbol: "₹",
  cartEndpoint: "https://quickstart-429369cf.myshopify.com/",
  checkout: "shopify",
  fixtures: sections.map((s, i) => ({ ...s, name: aisles[i] })),
  categories: [...aisles],
  products: aisles.flatMap((category, i) => {
    const items = products.filter((p) => p.category === category);
    const front = Math.ceil(items.length / 2);
    return items.map((p, index) => {
      const near = index < front;
      const count = near ? front : items.length - front;
      const file = new URL(p.image).pathname.split("/").pop();
      const image = photos["../../Stillweather/images/" + file] ?? p.image;
      const variants = p.variants.map((v) => ({ ...v, image }));
      return {
        ...p,
        variants,
        info: { ...p.info, benefits: undefined, results: undefined },
        ...variantDetails({ image }, variants[0]),
        category,
        color: colors[i],
        shape: /Mask|Gel Moisturizer|Overnight Cream|Cleansing Balm/.test(
          p.name,
        )
          ? "jar"
          : /Lip Balm/.test(p.name)
            ? "lip"
            : /Serum|Oil|Mist/.test(p.name)
              ? "bottle"
              : "pump",
        side: near ? ("front" as const) : ("back" as const),
        column: 3 + (((index % front) - (count - 1) / 2) * 5) / count,
        facings: 3,
      };
    });
  }),
};
