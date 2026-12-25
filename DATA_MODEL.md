# Stroll data model

**Running in Convex development.** The first import from [Skincare](https://osmosisbeauty.com/collections/skincare), [Wellness](https://osmosisbeauty.com/collections/wellness) and [Makeup](https://osmosisbeauty.com/collections/makeup) published 10 products per department, 34 variants and 30 primary shelf groups. The 34 image files total 1,021,645 bytes. A repeat import reused all 34 files.

## Running and refreshing

- Run `npm run dev` with `VITE_CONVEX_URL` in the CLI-generated `.env.local` to open the connected store. Without the URL the app loads the [original fictional catalog](src/catalog.json).
- Run `npx convex dev --once` to sync function changes to the configured development deployment. Run `npx convex run importer:sync` to refresh the sample manually. No recurring fetches are scheduled.
- The [importer](convex/importer.ts) requests the first 10 products in each collection's current order. New arrivals can displace products on refresh. Short or overlapping collections abort publication. The [public query](convex/catalog.ts) serves the last complete sample while a refresh runs. Only internal Convex functions can import or publish.
- The [schema](convex/schema.ts) defines the five tables below. The source URLs are internal. The browser subscribes to `catalog:storefront` and receives Convex image URLs. The cart stays in browser storage.

## Agreed scope

- **One Shopify store, [Osmosis Beauty](https://osmosisbeauty.com/), set up by the Stroll team.** Shoppers enter the configured store. There is no public store creation or URL import.
- **Serve product images from Convex File Storage.** Only the importer contacts the source image CDN. Browsing Stroll never triggers a request to that CDN, even when a file is missing.
- **Every published product has a physical location.** Shoppers can find it in search, walk to it and select it on a shelf. The same product can appear in several places, with several units in each place.
- **Guest shopping only.** Save Shopify product IDs, variant IDs and quantities in a local cart. Checkout opens the merchant's Shopify cart for review. No shopper accounts or server-side Stroll carts.

## First store and catalog size

The [Osmosis public catalog](https://osmosisbeauty.com/products.json?limit=250) returned 117 products, 158 variants and 524 gallery image references on 25 December 2026. Those references contained 496 distinct URLs. Every product had at least one image. These figures describe the full store for planning. The development importer intentionally stops after the first 10 products in each department.

Use the [storefront's departments](https://osmosisbeauty.com/) for the floor plan. Start with Skincare, Wellness and Makeup, with smaller shelf groups such as Cleansers within Skincare. Use US prices in USD for the first layout. A product can appear in several collections and still have one catalog record.

The prototype's 16 table positions would leave at least 101 products without a home if all 117 were published. Plan shelf capacity from the full import before adding duplicates. Count extra space for variants displayed separately.

## How a shelf works

A product is what a shopper looks for. A variant is the size, shade or other option they buy. A placement describes a contiguous group of packages on one shelf. Moving the group changes directions without changing anyone's cart.

For example, [Cleanse](https://osmosisbeauty.com/products/cleanse) and [Deep Clean](https://osmosisbeauty.com/products/deep-clean) each have two sizes. A proposed shelf could look like this from above. Prices are from the catalog snapshot.

```text
Skincare · Bay A · Left side · Shelf 2

             Cleanse 50 mL     Cleanse 200 mL     Deep Clean 50 mL
Back         [ C ][ C ][ C ]   [  C  ][  C  ]
Front        [ C ][ C ][ C ]   [  C  ][  C  ]     [ D ][ D ]
Price rail         $28               $44              $28
                                Aisle
```

Cleanse 50 mL has three **facings** (packages side by side) and a **depth** of two (units from front to back). Six bottles share one placement, one image, one price label and one click target. A second group at the end of the aisle gets a separate placement referencing the same product. Display counts describe the scene. Shopify determines availability.

Give visually distinct variants adjacent groups when space permits. For [Mineral Pressed Base](https://osmosisbeauty.com/products/pressed-base), both shade and compact versus refill affect the image. Keep every variant selectable in product details. A shopper looking for a particular shade should get directions to its exact group when present, or to the product with the shade selected in details.

## Convex records

Use Convex document IDs for relationships. Keep Shopify's numeric product and variant IDs as decimal strings for imports, local carts and links. Scope every lookup to the configured store and validate that references belong to it.

| Table        | Fields and relationships                                                                                                 | Lookup                                 |
| ------------ | ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------- |
| `stores`     | Shop domain, name, verified permalink endpoint, section names, template key and last successful sync time                | Domain                                 |
| `products`   | Store, Shopify product ID, category, title, plain text description and ordered gallery of image references with captions | Store + Shopify product ID or category |
| `variants`   | Store, product, Shopify variant ID, option title, decimal price string, USD currency, availability and image reference   | Store + Shopify variant ID or product  |
| `images`     | Store, versioned source URL, Convex storage ID, dimensions, byte size and content type                                   | Store + source URL                     |
| `placements` | Store, product, department, side, shelf, starting column, facings and depth                                              | Store + shelf address or product       |

## Image storage and layout

The sample includes primary and variant images only. The importer deduplicates versioned URLs, checks the image host, type and size, and [stores files in Convex](https://docs.convex.dev/file-storage/store-files) in batches of three. If an image fails, the next manual run can reuse completed files. Old files stay cached for reuse. The client uses [Convex file URLs](https://docs.convex.dev/file-storage/serve-files) or locally drawn packaging. Descriptions are converted to plain text before publishing.

Each department occupies a two-sided island. Five groups on each side hold three copies each, one row deep. The [renderer](src/store/interior.ts) adds a product photo above each group. The fourth island repeats four featured items. Shapes and colors are approximations from the room template. The imported images show the actual packaging.

The importer reserves existing slots for returning products before filling vacancies. New catalog rows and placements become visible together in one transaction. The advisor and product details use the department, side and column to route a shopper to the correct group. Items outside the current sample have no active catalog entry.

Expanding beyond ten items per department would require extra fixtures and a capacity check before increasing the import limit. The earlier shelf example illustrates a possible larger layout.

## Local cart and Shopify handoff

Use one browser storage key per configured shop domain. Each line saves the product ID, variant ID and quantity. The two quantities in the example URL below come from the browser handoff check.

Adding the same variant from a second display increments the same line. Different sizes or shades stay separate. Resolve titles, images and prices from the latest catalog. Flag removed or unavailable choices for review without silently substituting variants.

When the shopper selects **Checkout**, check each product–variant pair and positive integer quantity. Build a [Shopify cart permalink](https://shopify.dev/docs/agents/carts-and-checkout/permalinks) from the merchant's verified endpoint. Send only variant IDs and quantities and set `continue_to=/cart` so the shopper can review the cart on Shopify.

```text
https://osmosisbeauty.com/buy/29574117130349:2,29574117097581:1?continue_to=/cart
```

The [Osmosis Shopify profile](https://osmosisbeauty.com/.well-known/ucp) advertises `https://osmosisbeauty.com/buy`. The example combines Purify in both sizes. Verify the resulting cart before launch. If the link exceeds Shopify's 2,048-byte limit, keep the cart intact and ask the shopper to reduce the number of distinct items.

Shopify confirms final prices, stock and purchase. Keep the local cart available on return because opening the link does not confirm an order.

## Verification

Run `npm test` for [import, placement, advisor and cart tests](tests/osmosis.test.mjs). The live browser check verified all three category counts, variant selection, cart persistence across reload, advisor directions and the generated two-variant link. It intercepted navigation before Shopify. No image requests reached the merchant or Shopify during browsing.
