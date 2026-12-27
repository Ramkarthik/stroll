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
  const { items, valid, total, cartUrl } = reviewCart(store, cart.lines);
  const shopify = store.checkout === "shopify";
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
                  ? optionName(variant.title) +
                    " · " +
                    (store.currencySymbol ?? "$") +
                    variant.price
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
              ? `Subtotal ${store.currencySymbol ?? "$"}${total.toFixed(2)}`
              : "Remove unavailable items to continue."}
          </p>
          {valid && (
            <p>
              {shopify
                ? "Review current prices and availability on Shopify before checkout."
                : "Demo only. No payment or order will be made."}
            </p>
          )}
          <button
            className="primary visit"
            disabled={!valid}
            onClick={() => {
              if (cartUrl) {
                window.location.assign(cartUrl);
                return;
              }
              cart.clear();
              setCompleted(true);
            }}
          >
            <ShoppingBag />{" "}
            {shopify ? "Continue to Shopify cart" : "Demo checkout"}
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
