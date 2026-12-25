import { useState } from "react";
import { changeQuantity, readCart, type CartLine } from "./store/cart";
const key = "stroll:cart:osmosisbeauty.com";
export function useCart() {
  const [lines, setLines] = useState<CartLine[]>(() => {
    try {
      return readCart(localStorage.getItem(key));
    } catch {
      return [];
    }
  });
  function update(productId: string, variantId: string, delta: number) {
    const next = changeQuantity(lines, productId, variantId, delta);
    setLines(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* Private browsing can restrict persistence. */
    }
  }
  return {
    lines,
    update,
    count: lines.reduce((total, item) => total + item.quantity, 0),
  };
}
