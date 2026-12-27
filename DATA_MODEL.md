# Stroll data model

The storefront uses [Little Interlude](https://little-interlude-11689b2c.liquid.mock.shop/), a Shopify mock store. The snapshot contains 28 products with 44 variants and 28 photos. The two main collections supply nine skin and body items, four hair items and fifteen makeup items. Sheer Radiance Originals features four of those same products.

## Running and refreshing

Run `npm run dev` to browse. Without a Convex URL the app uses the same snapshot and local photos with scripted advisors.

1. Run `node scripts/refresh-store.mjs` to refresh the snapshot and photos. The mock shop serves HTML, so the script reads paginated collection links, Shopify product IDs and JSON-LD offers from the product pages. Check the changes in `convex/interlude.json` and `public/interlude/`. The script and [catalog checks](convex/shop.ts) expect the current collection sizes.
2. Run `npx convex run --push importer:sync` to load the snapshot into the configured development deployment. The [importer](convex/importer.ts) caches product images in Convex File Storage by URL and [publishes](convex/catalog.ts) products, variants and placements together. Each product uses one photo across its variants. The product ID serves as the local image key.
3. Run `npm test` and `npx convex run catalog:storefront` to check the floor and published catalog.

Each department has a two-sided island. The photo and price card both open the product details. Each wall shelf shows up to three photos. Fractional column positions center the island displays along each side. Open `?campaign=sheer-radiance-originals` for the featured collection or `?studio` to create a custom display.

## Convex records

Use Convex document IDs for relationships. Keep Shopify's numeric product and variant IDs as decimal strings for imports, local carts and links. Scope every lookup to the configured store and validate that references belong to it.

| Table        | Fields and relationships                                                                                                 | Lookup                                 |
| ------------ | ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------- |
| `stores`     | Shop domain, name, mock storefront URL, section names, template key and last successful sync time                | Domain                                 |
| `products`   | Store, Shopify product ID, category, title, description, product page information and ordered gallery of image references with captions | Store + Shopify product ID or category |
| `variants`   | Store, product, Shopify variant ID, option title, decimal price string, USD currency, availability and image reference   | Store + Shopify variant ID or product  |
| `images`     | Store, versioned source URL, Convex storage ID, dimensions, byte size and content type                                   | Store + source URL                     |
| `placements` | Store, product, department, side, shelf, starting column, facings and depth                                              | Store + shelf address or product       |
| `productEmbeddings` | Store, product, embedding model and one 512-dimensional vector per indexed product | Product or vector filtered by store |
| `advisorUsage` | Store, service, minute and UTC day buckets with request counts | Store + service |

## Shopping advisor

The development deployment has an OpenAI key and embeddings for all 28 products. To configure another development deployment, set the secret interactively with `npx convex env set OPENAI_API_KEY` and run `npx convex run ai:indexProducts` after publishing the catalog. Keep this key server-side. The browser only needs the Convex URL.

The [indexer](convex/ai.ts) uses `text-embedding-3-small` for each product’s name, department, up to 4,000 characters of its description and the available product page sections, including every FAQ question and answer. The [advisor](convex/lib/shopping.ts) also receives these sections as separate fields for each candidate so it can consult the original wording. A catalog refresh drops vectors for removed products or changed search text and schedules indexing after publication. Prices, availability and shelf moves do not require new embeddings. The indexer checks for changes again before saving. Rerun it after a failed batch. An unchanged catalog returns `{ "indexed": 0 }`.

The [advisor action](convex/advisor.ts) embeds the question and recognized shopping concerns and ranks the store’s 28 products with Convex vector search. It prioritizes named and selected products, removes unavailable variants and applies recognized price limits. The [shopping rules](convex/lib/shopping.ts) normally send six candidates to `gpt-6-luna` with reasoning effort set to `none`. Routine and concern requests also include matches from the relevant departments to give the model alternatives for different steps.

The model can select a single item or two to five ordered steps by product and variant number. For a revision it returns only changed roles. Convex preserves the other selections, rejects duplicate or unavailable choices and checks a stated total budget. The browser resolves the IDs against the storefront and shows each step, its price and the total. It names replacements and flags omissions when no substitute fits. Each cart action is explicit. Updating a routine leaves the cart unchanged. Recommendations use catalog descriptions, which can be incomplete. Generated prose can still contain mistakes.

The [browser session](src/store/advisorSession.ts) shares up to 12 recognized concern labels and the latest routine’s roles and product and variant IDs across both associates in the current store and tab. The session survives reloads. **Clear chat & memory** resets it. Chat transcripts stay in the open conversation. If storage is blocked, the current conversation can still use its in-memory context.

For connected questions, the app sends the current question and the open conversation to Convex, including the greeting, previous questions, replies and product cards. OpenAI receives this context with shopping preferences and numbered catalog options. Guarded turns are excluded. Beyond 256 prior turns or 48,000 history characters the app falls back to local catalog help. Stroll does not write shopper profiles, transcripts or carts to Convex. Common greetings and menu actions run locally. After any voice transcription, detected medical or personal safety questions skip OpenAI and get a doctor referral. The app excludes medical labels from later prompts. It can still use an explicit ingredient preference to exclude products whose descriptions, details, benefits or ingredient lists mention that ingredient. Missing information cannot establish safety.

Guest AI requests share a development limit of 20 per minute and 300 per UTC day across both advisors. These calls consume OpenAI credits. The counters include failed attempts. If the key or index is missing, the limit is reached, or the request fails, the [chat](src/Conversation.tsx) labels the scripted catalog reply. The offline demo runs entirely on scripted replies.

The advisor [holds the product](src/store/presentation.ts) shown in the current reply or the first item in a newly recommended routine. The [3D preview](src/store/sample.ts) estimates the shape from the selected variant’s stored photo. Irregular sets use an illustrated carton. The shelf model is a fallback while the photo loads. No new assets or poses are saved to Convex.

### Voice chat

In the connected store, tap the microphone to start and tap again to send, or hold it while speaking and release to send. The [microphone control](src/useVoice.ts) needs HTTPS or localhost and stops recording after 30 seconds. Cancel discards the recording. Typed questions and suggestion buttons stay silent.

Set `ASSEMBLYAI_API_KEY` on each Convex deployment with `npx convex env set ASSEMBLYAI_API_KEY`. The [voice actions](convex/voice.ts) send the recording to [AssemblyAI Sync](https://www.assemblyai.com/docs/api-reference/sync-api/transcribe) for transcription. The transcript follows the usual chat flow with a 240-character limit. For voice questions only, the advisor supplies a short spoken answer alongside its full text. The [local fallback](src/store/spokenReply.ts) handles scripted responses and unusable summaries. AssemblyAI receives the short answer for synthesis using [Selena for Aisha and Gregorio for Kenji](https://www.assemblyai.com/docs/tts/voices). Stroll saves neither recordings nor synthesized clips to storage. Transcription and synthesis each have their own limit of 20 calls per minute and 300 per UTC day across both advisors.

## Cart

The [cart](src/useCart.ts) stores variant IDs and quantities in browser storage scoped to the mock shop and campaign. The cart checks each variant against current availability and shows the USD total. Demo checkout clears the local cart. It sends no payment or order. A separate link opens the mock shop.

## Shared visits

The storefront advertises shared visits when the Convex functions are installed. Choose **Invite**, enter your name, select a gender or **Prefer not to say**, and choose **Copy invite link** to start a shared visit. Open **Invite** again to copy the link or leave. Recipients make the same choices before joining. Each visitor gets a distinct avatar slot for the visit. A link admits at most three simultaneous shoppers, including the host. Leaving or timing out frees a spot. Anyone who has it can see display names, avatars, positions and the product and variant currently open. The room token is in the URL fragment. Each visitor has a separate private token for updating their position.

The `visitors` table stores the current product and variant IDs while details are open, display name, current position, orientation, avatar selection and slot, room and visitor tokens, and last update time. Leaving removes the row. A scheduled check removes rows after 30 seconds of inactivity. Carts and chats are excluded.
