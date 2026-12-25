import { useState } from "react";
import { reportCheckoutError } from "./sentry";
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
  const [failed, setFailed] = useState(false);
  const { items, url } = reviewCart(store, cart.lines);
  return (
    <>
      {!items.length && <p>Your cart is empty.</p>}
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
            {url
              ? "Checkout clears your Stroll cart and opens Osmosis Beauty for review."
              : "Remove unavailable items or reduce the number of products to continue."}
          </p>
          <button
            className="primary visit"
            disabled={!url}
            onClick={() => {
              if (!url) return;
              try {
                location.assign(url);
                cart.clear();
              } catch (error) {
                reportCheckoutError(error);
                setFailed(true);
              }
            }}
          >
            <ShoppingBag /> Checkout
          </button>
          {failed && (
            <p role="alert">Checkout couldn’t open. Please try again.</p>
          )}
        </>
      )}
      <button className="surface visit" onClick={back}>
        Continue shopping
      </button>
    </>
  );
}
