import { useState } from "react";

import { Minus, Plus, ShoppingBag } from "lucide-react";
import { reviewCart } from "./store/cart";
import type { useCart } from "./useCart";
import { optionName, type Storefront } from "./store/catalog";
export function Cart({
  store,
  cart,
  back,
}: {
  store: Storefront;
  cart: ReturnType<typeof useCart>;
  back: () => void;
}) {
  const [completed, setCompleted] = useState(false);
  const { items, valid, total } = reviewCart(store, cart.lines);
  return (
    <>
      {!items.length && (
        <p role="status">
          {completed
            ? "Demo checkout complete. No order was placed."
            : "Your cart is empty."}
        </p>
      )}
      {items.map(({ product, variant, line }) => {
        const name = product?.name ?? "Removed item";
        return (
          <div className="cart-line" key={line.shopifyVariantId}>
            {variant?.image && <img src={variant.image} alt="" />}
            <div>
              <strong>{name}</strong>
              <p>
                {variant?.available
                  ? optionName(variant.title) + " · $" + variant.price
                  : "Unavailable"}
              </p>
            </div>
            <button
              aria-label={"Remove one " + name}
              onClick={() =>
                cart.update(line.shopifyProductId, line.shopifyVariantId, -1)
              }
            >
              <Minus />
            </button>
            {line.quantity}
            <button
              aria-label={"Add one " + name}
              disabled={!variant?.available}
              onClick={() =>
                cart.update(line.shopifyProductId, line.shopifyVariantId, 1)
              }
            >
              <Plus />
            </button>
          </div>
        );
      })}
      {items.length > 0 && (
        <>
          <p>
            {valid
              ? `Total $${total.toFixed(2)} · Demo only. No payment or order will be made.`
              : "Remove unavailable items to continue."}
          </p>
          <button
            className="primary visit"
            disabled={!valid}
            onClick={() => {
              cart.clear();
              setCompleted(true);
            }}
          >
            <ShoppingBag /> Demo checkout
          </button>
          <a href={store.cartEndpoint} target="_blank" rel="noreferrer">
            Visit {store.name}
          </a>
        </>
      )}
      <button className="surface visit" onClick={back}>
        Continue shopping
      </button>
    </>
  );
}
