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

// Only add missing variants. A shopper may have already picked a quantity
// or added a product shared by two routines.
export function routineAdditions(
  lines: CartLine[],
  steps: { productId: string; variantId?: string }[],
): CartLine[] | undefined {
  const pending: CartLine[] = [];
  for (const { productId, variantId } of steps) {
    if (!variantId) return;
    if (
      lines.some(
        (l) =>
          l.shopifyProductId === productId && l.shopifyVariantId === variantId,
      )
    )
      continue;
    pending.push({
      shopifyProductId: productId,
      shopifyVariantId: variantId,
      quantity: 1,
    });
  }
  return pending;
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
  const shopify = store.checkout === "shopify";
  const valid =
    (!shopify || Boolean(store.cartEndpoint)) &&
    items.length > 0 &&
    items.every(
      ({ variant, line }) =>
        variant?.available &&
        (!shopify || /^[1-9]\d*$/.test(variant.id)) &&
        Number.isSafeInteger(line.quantity) &&
        line.quantity > 0,
    );
  const checkoutUrl =
    valid && shopify
      ? new URL(
          "/cart/" +
            lines.map((l) => l.shopifyVariantId + ":" + l.quantity).join(","),
          store.cartEndpoint,
        ).href
      : undefined;
  return {
    items,
    valid,
    checkoutUrl,
    cartUrl: checkoutUrl && checkoutUrl + "?storefront=true",
    total: items.reduce(
      (total, { variant, line }) =>
        total + Number(variant?.price ?? 0) * line.quantity,
      0,
    ),
  };
}

// Chat checkout is scoped to the displayed selection. Keep unrelated lines
// in the saved cart and use one unit for items not yet added.
export function chatCheckout(
  store: Storefront,
  lines: CartLine[],
  selection: { productId: string; variantId?: string }[],
) {
  if (store.checkout !== "shopify") return;
  const selected = selection.map(
    ({ productId, variantId }) =>
      lines.find(
        (line) =>
          line.shopifyProductId === productId &&
          line.shopifyVariantId === variantId,
      ) ?? {
        shopifyProductId: productId,
        shopifyVariantId: variantId ?? "",
        quantity: 1,
      },
  );
  const { checkoutUrl, total } = reviewCart(store, selected);
  return checkoutUrl ? { url: checkoutUrl, total } : undefined;
}
