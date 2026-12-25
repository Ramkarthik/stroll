# Stroll data model

**Running in Convex development.** The first import from [Skincare](https://osmosisbeauty.com/collections/skincare), [Wellness](https://osmosisbeauty.com/collections/wellness) and [Makeup](https://osmosisbeauty.com/collections/makeup) published 10 products per department, 34 variants and 30 primary shelf groups. The 34 image files total 1,021,645 bytes. A repeat import reused all 34 files.

## Running and refreshing

- Run `npm run dev` with `VITE_CONVEX_URL` in the CLI-generated `.env.local` to open the connected store. Without the URL the app loads the [original fictional catalog](src/catalog.json).
- Run `npx convex dev --once` to sync function changes to the configured development deployment. Run `npx convex run importer:sync` to refresh the sample manually. No recurring fetches are scheduled.
- The [importer](convex/importer.ts) requests the first 10 products in each collection's current order. New arrivals can displace products on refresh. Short or overlapping collections abort publication. The [public query](convex/catalog.ts) serves the last complete sample while a refresh runs. Only internal Convex functions can import or publish.
- The [schema](convex/schema.ts) defines the seven tables below. The source URLs are internal. The browser subscribes to `catalog:storefront` and receives Convex image URLs. The cart stays in browser storage.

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
| `products`   | Store, Shopify product ID, category, title, description, product page information and ordered gallery of image references with captions | Store + Shopify product ID or category |
| `variants`   | Store, product, Shopify variant ID, option title, decimal price string, USD currency, availability and image reference   | Store + Shopify variant ID or product  |
| `images`     | Store, versioned source URL, Convex storage ID, dimensions, byte size and content type                                   | Store + source URL                     |
| `placements` | Store, product, department, side, shelf, starting column, facings and depth                                              | Store + shelf address or product       |
| `productEmbeddings` | Store, product, embedding model and one 512-dimensional vector per indexed product | Product or vector filtered by store |
| `advisorUsage` | Store, service, minute and UTC day buckets with request counts | Store + service |

## Product page information

After selecting the 30 products, the [importer](convex/importer.ts) reads three pages at a time from the store’s product URLs. The [page parser](convex/lib/productPage.ts) checks the Shopify product ID and looks only inside the product information panel. It keeps the available Product Details, Benefits, How to Use, Results and Ingredients text, and preserves each FAQ as an ordered question and answer pair. The product’s original Shopify description stays separate. A failed fetch, mismatched ID, missing panel or malformed FAQ aborts the refresh before publication.

The December 25 development refresh found 24 Product Details sections, seven Benefits sections, 19 FAQ pairs on seven products, 29 How to Use sections, nine Results sections and 29 ingredient lists. Under the Mistletoe Lip Kit had a description and an empty information panel. Some Results describe a protocol with multiple products. The advisor receives that text as manufacturer-reported context. Image references and the source page URL stay in Convex.

Ten wellness pages use label images for Ingredients. The parser matches reviewed ingredient transcriptions by filename and version. The transcriptions cover ingredient names and label allergen statements and omit dosages. When a version changes, the importer retains the new image reference and reports its product page in `unverifiedLabels`. Check the new label, update the versioned transcription in the parser and rerun `npx convex run importer:sync` before relying on that ingredient list.

## Shopping advisor

The development deployment has an OpenAI key and embeddings for all 30 products. To configure another development deployment, set the secret interactively with `npx convex env set OPENAI_API_KEY` and run `npx convex run ai:indexProducts` after publishing the catalog. Keep this key server-side. The browser only needs the Convex URL.

The [indexer](convex/ai.ts) uses `text-embedding-3-small` for each product’s name, department, up to 4,000 characters of its description and the available product page sections, including every FAQ question and answer. The [advisor](convex/lib/shopping.ts) also receives these sections as separate fields for each candidate so it can consult the original wording. A catalog refresh drops vectors for removed products or changed search text and schedules indexing after publication. Prices, availability and shelf moves do not require new embeddings. The indexer checks for changes again before saving. Rerun it after a failed batch. An unchanged catalog returns `{ "indexed": 0 }`.

The [advisor action](convex/advisor.ts) embeds the question and recognized shopping concerns and ranks the store’s 30 products with Convex vector search. It prioritizes named and selected products, removes unavailable variants and applies recognized price limits. The [shopping rules](convex/lib/shopping.ts) normally send six candidates to `gpt-4.1-mini`. Routine and concern requests also include matches from the relevant departments to give the model alternatives for different steps.

The model can select a single item or two to five ordered steps by product and variant number. For a revision it returns only changed roles. Convex preserves the other selections, rejects duplicate or unavailable choices and checks a stated total budget. The browser resolves the IDs against the storefront and shows each step, its price and the total. It names replacements and flags omissions when no substitute fits. Each cart action is explicit. Updating a routine leaves the cart unchanged. Recommendations use catalog descriptions, which can be incomplete. Generated prose can still contain mistakes.

The [browser session](src/store/advisorSession.ts) shares up to 12 recognized concern labels and the latest routine’s roles and product and variant IDs across both associates in the current store and tab. The session survives reloads. **Clear chat & memory** resets it. Chat transcripts stay in the open conversation. If storage is blocked, the current conversation can still use its in-memory context.

For connected questions, the app sends the question, up to one previous question, relevant IDs, routine roles and recognized shopping preferences to Convex. OpenAI receives question text, shopping preferences and numbered catalog options. Stroll does not write shopper profiles, transcripts or carts to Convex. Common greetings and menu actions run locally. After any voice transcription, detected medical or personal safety questions skip OpenAI and get a doctor referral. The app excludes medical labels from later prompts. It can still use an explicit ingredient preference to exclude products whose descriptions, details, benefits or ingredient lists mention that ingredient. Missing information cannot establish safety.

Guest AI requests share a development limit of 20 per minute and 300 per UTC day across both advisors. These calls consume OpenAI credits. The counters include failed attempts. If the key or index is missing, the limit is reached, or the request fails, the [chat](src/Conversation.tsx) labels the scripted catalog reply. The fictional demo runs entirely on scripted replies.

The advisor [holds the product](src/store/presentation.ts) shown in the current reply or the first item in a newly recommended routine. The [3D preview](src/store/sample.ts) estimates the shape from the selected variant’s stored photo. Irregular sets use an illustrated carton. The shelf model is a fallback while the photo loads. No new assets or poses are saved to Convex.

### Voice chat

In the connected store, tap the microphone to start and tap again to send, or hold it while speaking and release to send. The [microphone control](src/useVoice.ts) needs HTTPS or localhost and stops recording after 30 seconds. Cancel discards the recording. Typed questions and suggestion buttons stay silent.

Set `ASSEMBLYAI_API_KEY` on each Convex deployment with `npx convex env set ASSEMBLYAI_API_KEY`. The [voice actions](convex/voice.ts) send the recording to [AssemblyAI Sync](https://www.assemblyai.com/docs/api-reference/sync-api/transcribe) for transcription. The transcript follows the usual chat flow with a 240-character limit. For voice questions only, the advisor supplies a short spoken answer alongside its full text. The [local fallback](src/store/spokenReply.ts) handles scripted responses and unusable summaries. AssemblyAI receives the short answer for synthesis using [Selena for Aisha and Gregorio for Kenji](https://www.assemblyai.com/docs/tts/voices). Stroll saves neither recordings nor synthesized clips to storage. Transcription and synthesis each have their own limit of 20 calls per minute and 300 per UTC day across both advisors.

## Image storage and layout

Convex File Storage holds primary and variant images only. The importer deduplicates versioned URLs, checks the image host, type and size, and [stores files in Convex](https://docs.convex.dev/file-storage/store-files) in batches of three. If an image fails, the next manual run can reuse completed files. Old files stay cached for reuse. The client uses [Convex file URLs](https://docs.convex.dev/file-storage/serve-files) or locally drawn packaging. Descriptions are converted to plain text before publishing.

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

Once the link is valid, clicking **Checkout** clears the Stroll cart from memory and browser storage before redirecting. The cart stays empty even if the shopper returns without completing the order. Shopify confirms final prices, stock and purchase.

## Verification

Run `npm test` for [import, placement, advisor and cart tests](tests/osmosis.test.mjs), [product page and embedding tests](tests/productPage.test.mjs), [AI selection and validation tests](tests/ai.test.mjs) and [routine and session tests](tests/routines.test.mjs). The tests require no API key. To check the connected advisor, ask for a gentle cleanser under $35, add it from the chat and check the matching size and quantity in the cart.

The live browser check verified all three category counts, variant selection, cart persistence across reload, advisor directions and the generated two-variant link. It intercepted navigation before Shopify. No image requests reached the merchant or Shopify during browsing.
