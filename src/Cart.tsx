import { useState } from "react";

import {
  ArrowRight,
  ArrowUpRight,
  Minus,
  Plus,
  ShoppingBag,
} from "lucide-react";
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
  const money = (amount: number) =>
    (store.currencySymbol ?? "$") + amount.toFixed(2);
  return (
    <div className="cart-review">
      {!items.length ? (
        <div className="cart-empty" role="status">
          <ShoppingBag />
          <p>
            {completed
              ? "Demo checkout complete. No order was placed."
              : "Your cart is empty."}
          </p>
        </div>
      ) : (
        <>
          <div className="cart-meta">
            <span>
              {cart.count} {cart.count === 1 ? "item" : "items"}
            </span>
            <a href={store.cartEndpoint} target="_blank" rel="noreferrer">
              Visit {store.name} <ArrowUpRight aria-hidden="true" />
            </a>
          </div>
          {items.map(({ product, variant, line }) => {
            const name = product?.name ?? "Removed item";
            const update = (delta: number) =>
              cart.update(line.shopifyProductId, line.shopifyVariantId, delta);
            return (
              <div className="cart-line" key={line.shopifyVariantId}>
                {variant?.image && <img src={variant.image} alt="" />}
                <div className="cart-description">
                  <strong>{name}</strong>
                  <p>
                    {variant?.available
                      ? optionName(variant.title)
                      : "Unavailable"}
                    {variant?.available &&
                      line.quantity > 1 &&
                      ` · ${money(Number(variant.price))} each`}
                  </p>
                  <div className="cart-quantity">
                    <button
                      aria-label={"Remove one " + name}
                      onClick={() => update(-1)}
                    >
                      <Minus />
                    </button>
                    {line.quantity}
                    <button
                      aria-label={"Add one " + name}
                      disabled={!variant?.available}
                      onClick={() => update(1)}
                    >
                      <Plus />
                    </button>
                  </div>
                </div>
                {variant?.available && (
                  <strong>
                    {money(Number(variant.price) * line.quantity)}
                  </strong>
                )}
              </div>
            );
          })}
          <div className="cart-summary" aria-live="polite">
            {valid ? (
              <>
                <div className="cart-subtotal">
                  <span>Subtotal</span>
                  <strong>{money(total)}</strong>
                </div>
                <p>
                  {shopify
                    ? "Confirm prices and availability on Shopify."
                    : "Demo only. No payment or order will be made."}
                </p>
              </>
            ) : (
              <p>Remove unavailable items to continue.</p>
            )}
          </div>
          <button
            className="primary"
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
            {shopify ? "Continue to Shopify cart" : "Demo checkout"}
            <ArrowRight aria-hidden="true" />
          </button>
        </>
      )}
      <button className="cart-back" onClick={back}>
        Continue shopping
      </button>
    </div>
  );
}
