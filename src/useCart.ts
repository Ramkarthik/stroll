import { domain } from "../convex/shop";
import { useState } from "react";
import { changeQuantity, readCart, type CartLine } from "./store/cart";
export function useCart(ids?: string[], endpoint?: string) {
  const key =
    "stroll:cart:" +
    (endpoint ? new URL(endpoint).hostname : domain) +
    (ids ? ":" + [...ids].sort().join(",") : "");
  const [lines, setLines] = useState<CartLine[]>(() => {
    try {
      return readCart(localStorage.getItem(key));
    } catch {
      return [];
    }
  });
  function save(next: CartLine[]) {
    setLines(next);
    try {
      if (next.length) localStorage.setItem(key, JSON.stringify(next));
      else localStorage.removeItem(key);
    } catch {
      /* Private browsing can restrict persistence. */
    }
  }
  return {
    lines,
    update(productId: string, variantId: string, delta: number) {
      save(changeQuantity(lines, productId, variantId, delta));
    },
    addItems(items: CartLine[]) {
      save([...lines, ...items]);
    },
    clear: () => save([]),
    count: lines.reduce((total, item) => total + item.quantity, 0),
  };
}
