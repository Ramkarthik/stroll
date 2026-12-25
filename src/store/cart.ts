import type { Storefront } from "./catalog.ts";

export type CartLine = {
  shopifyProductId: string;
  shopifyVariantId: string;
  quantity: number;
};

export function changeQuantity(
  lines: CartLine[],
  productId: string,
  variantId: string,
  delta: number,
) {
  const prior = lines.find((l) => l.shopifyVariantId === variantId);
  const quantity = (prior?.quantity ?? 0) + delta;
  if (!Number.isSafeInteger(quantity)) return lines;
  if (quantity <= 0) return lines.filter((l) => l !== prior);
  if (prior) return lines.map((l) => (l === prior ? { ...l, quantity } : l));
  return [
    ...lines,
    { shopifyProductId: productId, shopifyVariantId: variantId, quantity },
  ];
}

export function readCart(raw: string | null): CartLine[] {
  const parsed: unknown = JSON.parse(raw ?? "[]");
  if (!Array.isArray(parsed)) return [];
  const valid: CartLine[] = [];
  for (const line of parsed) {
    if (
      typeof line?.shopifyProductId === "string" &&
      typeof line.shopifyVariantId === "string" &&
      Number.isSafeInteger(line.quantity) &&
      line.quantity > 0
    ) {
      const { shopifyProductId, shopifyVariantId, quantity } = line;
      valid.push({ shopifyProductId, shopifyVariantId, quantity });
    }
  }
  return valid;
}

export function reviewCart(store: Storefront, lines: CartLine[]) {
  const items = lines.map((line) => {
    const product = store.products.find((p) => p.id === line.shopifyProductId);
    const variant = product?.variants?.find(
      (v) => v.id === line.shopifyVariantId,
    );
    return { product, variant, line };
  });
  const valid =
    items.length > 0 &&
    items.every(
      ({ variant, line }) =>
        variant?.available &&
        Number.isSafeInteger(line.quantity) &&
        line.quantity > 0,
    );
  const path = lines
    .map((l) => l.shopifyVariantId + ":" + l.quantity)
    .join(",");
  const url = store.cartEndpoint + "/" + path + "?continue_to=/cart";
  return {
    items,
    url: store.cartEndpoint && valid && url.length <= 2048 ? url : null,
  };
}
