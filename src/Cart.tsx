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
              ? "Review final prices and availability in your Osmosis Beauty cart."
              : "Remove unavailable items or reduce the number of products to continue."}
          </p>
          <button
            className="primary visit"
            disabled={!url}
            onClick={() => {
              if (url) location.assign(url);
            }}
          >
            <ShoppingBag /> Checkout
          </button>
        </>
      )}
      <button className="surface visit" onClick={back}>
        Continue shopping
      </button>
    </>
  );
}
