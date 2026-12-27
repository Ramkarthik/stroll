# Stroll

**Shop together, online.**

Stroll lets brands open a walkable 3D store for a product launch, seasonal promotion, or featured collection. Shoppers can explore on their own, invite friends to browse alongside them, ask a store advisor for help, and check out on the brand’s ecommerce site.

[**Watch the video demo**](https://drive.google.com/file/d/1w-BRBh5yOZenWvL6OsxUZVttTwgoCs2F/view?usp=sharing) · [Visit Stillweather](https://earnest-goose-601.convex.site/) · [Browse a sample campaign](https://earnest-goose-601.convex.site/?campaign=sheer-radiance-originals) · [Open Campaign Studio](https://earnest-goose-601.convex.site/?studio)

## Try the demo

### Shop with a friend

1. Open [Stillweather](https://earnest-goose-601.convex.site/) and walk over to the **Serums** display.
2. Choose **Invite**, enter a display name, pick an avatar, and select **Copy invite link**. Copying the link starts the shared visit.
3. Send the link to a friend or open it in a second browser window. Choose a different name and select **Join shared visit**.
4. Open **Daybreak Vitamin C Serum**. Your friend will see a card showing what you’re viewing. They can select the card to open the same product and, where available, the same variant.

A visit has room for **one host and two friends**. Visitors see one another’s names, avatars, movements, and current product selections. Everyone controls their own camera, advisor conversation, and shopping cart.

### Build a routine and check out

Choose **Ask help** on a product or approach Aisha or Kenji and select their speech bubble. Try these questions in the same conversation.

> Can I use this serum in the morning?
>
> Build me a simple morning routine around it.
>
> I already have a cleanser. Can you leave that out?

The advisor can use the selected product and earlier messages to answer follow-ups. With voice enabled, tap the microphone to start and tap again to send, or hold it down while speaking and release to send.

Add the missing routine items to your cart, or select **Checkout** in the conversation to buy just the displayed selection. Stroll carries over quantities for matching variants and leaves unrelated items in your saved cart. To review the entire cart, open the bag and choose **Continue to Shopify cart**. Shopify handles the rest of checkout.

### Create a campaign

[Campaign Studio](https://earnest-goose-601.convex.site/?studio) uses the Little Interlude catalog. Give the campaign a name, choose the store and trim colors, and pick **1–10 products** for the Featured table. You can also supply a wide banner image in a 19∶6 aspect ratio using a site-relative path or Shopify CDN URL.

Select **Open campaign** and share the resulting URL. It carries the assortment and design settings, so different campaigns can run alongside the regular store. Use **Invite** inside a campaign when you want shoppers to join the same live visit.

## Storefronts

|                | Stillweather                                                          | Little Interlude                                     |
| -------------- | --------------------------------------------------------------------- | ---------------------------------------------------- |
| Local route    | `/` or `/?store=stillweather`                                         | `/?store=interlude`                                  |
| Assortment     | 20 skincare products across Cleanse, Serums, Moisturize, and Sun Care | 28 products across skincare, haircare, and makeup    |
| Catalog source | Bundled Shopify snapshot and local product photos                     | Bundled mock catalog or a published Convex catalog   |
| Checkout       | Shopify cart and checkout links                                       | Simulated checkout. No order or payment is created.  |
| Campaign tools | Default branded boutique                                              | `/?studio` and `/?campaign=sheer-radiance-originals` |
| Shared visits  | Available with Convex connected                                       | Available after the Convex catalog is published      |

Stillweather uses fictional products for the demo. Its product data is a snapshot, so review availability and final pricing on Shopify. The advisor provides product guidance for the demo.

## Controls

| Action        | Desktop                                                                  | Touch                                |
| ------------- | ------------------------------------------------------------------------ | ------------------------------------ |
| Move          | Click the floor, use WASD, or use the arrow keys                         | Tap the floor or a department        |
| Look around   | Drag                                                                     | Swipe                                |
| Zoom          | Scroll or use + / −                                                      | Use + / −                            |
| Switch views  | Choose third person, first person, or the overhead map                   | Use the same camera controls         |
| Browse        | Approach a shelf or table and select a product                           | Tap a product or display label       |
| Talk to staff | Select a speech bubble, press E near an advisor, or choose **Ask a rep** | Tap a speech bubble or **Ask a rep** |

## Run locally

Use Node.js 22.23.4 to match CI, npm, and a browser with WebGL support. Run the following commands from the repository root.

### Quick preview

```sh
git clone https://github.com/Ramkarthik/stroll.git
cd stroll
npm ci
npm run dev
```

Open the local URL printed by Vite, usually [http://localhost:5173](http://localhost:5173). On a fresh clone, both storefronts have bundled products, scripted advisor replies, and a browser-local cart. You can also preview campaigns. No API keys or catalog import are required.

### Enable shared visits

Start Convex in a separate terminal and follow the setup prompts.

```sh
npx convex dev
```

Keep the process running. The CLI can run a local backend without a Convex account. Check that `.env.local` contains `VITE_CONVEX_URL`, then start or restart `npm run dev` so Vite picks up the URL.

Stillweather is ready for shared visits at this point. For a local test, use two visible browser windows. A link pointing to `localhost` only works on the same computer. For friends on other devices, use the hosted demo or a deployment they can reach.

### Enable AI and voice

Set each optional provider key on the target Convex deployment. These commands prompt for values.

```sh
npx convex env set OPENAI_API_KEY
npx convex env set ASSEMBLYAI_API_KEY
```

| Variable             | Where it belongs           | What it enables                                                                              |
| -------------------- | -------------------------- | -------------------------------------------------------------------------------------------- |
| `VITE_CONVEX_URL`    | Vite environment           | Connects the browser to Convex for visits, advisor actions, and the Little Interlude catalog |
| `OPENAI_API_KEY`     | Convex environment         | Generated advisor responses and Little Interlude product embeddings                          |
| `ASSEMBLYAI_API_KEY` | Convex environment         | Speech transcription and spoken advisor summaries                                            |
| `VITE_SENTRY_DSN`    | Vite environment, optional | Client error reporting through Sentry                                                        |

Vite embeds `VITE_*` values in the browser bundle. Keep provider keys in Convex. The frontend reads `.env.local` at startup and build time. The [example environment file](.env.example) lists only some settings.

### Publish Little Interlude to Convex

With `npx convex dev` running, use a second terminal to import the checked-in catalog and cache product photos in Convex file storage.

```sh
npx convex run importer:sync
```

The importer needs network access to the mock shop’s image host. It reports product, variant, downloaded image, and reused image counts. After publication, the storefront subscribes to the catalog and enables shared visits.

If the OpenAI key is already configured, publication schedules product indexing. If you add the key later, run the indexer once.

```sh
npx convex run ai:indexProducts
```

Stillweather uses its bundled catalog directly and skips both steps.

## How it works

| Area                 | Implementation                                                                                                                                                                                                                                           |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Store and navigation | React, TypeScript, Vite, Three.js, and React Three Fiber. [World.tsx](src/store/World.tsx) coordinates the camera, scene, and input. [layout.ts](src/store/layout.ts) defines fixtures and walkable paths.                                               |
| Shared visits        | [SharedVisit.tsx](src/SharedVisit.tsx) sends changes in position, facing, avatar, and product selection. [visits.ts](convex/visits.ts) assigns slots, enforces capacity, and streams other visitors through a reactive query.                            |
| Catalog              | [importer.ts](convex/importer.ts) caches images. [catalog.ts](convex/catalog.ts) publishes products, variants, and shelf placements. [schema.ts](convex/schema.ts) defines the tables and indexes.                                                       |
| Advisors             | [advisor.ts](convex/advisor.ts) selects catalog candidates and requests a response. [shopping.ts](convex/lib/shopping.ts) validates recommendations against the available options. [The local advisor](src/store/advisor.ts) handles scripted responses. |
| Voice                | [useVoice.ts](src/useVoice.ts) handles browser recording and playback. [voice.ts](convex/voice.ts) sends clips and short replies to AssemblyAI.                                                                                                          |
| Campaigns            | [CampaignStudio.tsx](src/CampaignStudio.tsx) builds a shareable URL. [campaign.ts](src/store/campaign.ts) reads it and lays out the Featured table.                                                                                                      |
| Cart                 | [useCart.ts](src/useCart.ts) saves lines in local storage by store and campaign selection. [cart.ts](src/store/cart.ts) checks variants and quantities and builds Shopify links.                                                                         |

### Data and service behavior

- **Presence** uses a room ID in the invite URL fragment. Convex removes inactive visitors after about 30 seconds. A hidden tab pauses presence updates.
- **Recommendations** use the Stillweather snapshot directly or Convex vector search over Little Interlude products. The configured chat and embedding models live in [models.ts](convex/models.ts). If generation is unavailable, the app can fall back to local catalog guidance.
- **Service limits** apply per store and service across guests. The current limits are 20 requests per minute and 300 per day for each of advisor replies, transcription, and speech synthesis.
- **Privacy** matters when testing with others. Anyone with the invite link can try to join while a spot is open. Advisor questions and conversation context may be sent to OpenAI, and voice clips go to AssemblyAI when enabled. Avoid entering personal information.

## Development and maintenance

| Command             | Purpose                                                                                         |
| ------------------- | ----------------------------------------------------------------------------------------------- |
| `npm run dev`       | Start Vite with hot reload                                                                      |
| `npm test`          | Run Node tests for navigation, campaigns, visits, recommendations, checkout, and other behavior |
| `npm run typecheck` | Check the frontend and Convex TypeScript projects                                               |
| `npm run lint`      | Run type checks and ESLint with zero warnings allowed                                           |
| `npm run build`     | Type-check and build the frontend into `dist/`                                                  |
| `npm run preview`   | Serve the built frontend locally                                                                |

### Refresh catalog snapshots

These maintenance scripts overwrite tracked files. Review the diff and run the tests before publishing changes.

- **Stillweather** — `node scripts/import-stillweather.mjs < products.json` reads a Shopify export from standard input and rewrites [src/stillweather.json](src/stillweather.json). It expects 20 distinct Stillweather products with one variant each and a specific description structure. Local photos live in [Stillweather/images](Stillweather/images).
- **Little Interlude** — `node scripts/refresh-store.mjs` downloads the mock catalog and photos into [convex/interlude.json](convex/interlude.json) and [public/interlude](public/interlude). After Convex has picked up the snapshot, run `npx convex run importer:sync` to publish it to your development deployment.

### Deploy

The [GitHub Actions workflow](.github/workflows/convex.yml) runs on pushes to `main` and supports manual runs on that branch. It installs dependencies, runs the tests, deploys the backend, then publishes the frontend. From an authenticated local CLI, `npm run deploy` performs both deployment steps against the selected project's **production** deployment.

The deployment builds Vite with the production Convex URL, deploys the backend, then uploads `dist/` through [Convex Static Hosting](https://github.com/convex/static-hosting). The component serves the storefront at `/` on the deployment’s `.convex.site` host. The app reserves `/api` for its own HTTP routes. The store is public and asks search engines to skip indexing it.

For automatic releases, set the GitHub Actions secret `CONVEX_DEPLOY_KEY` to a production deployment key with these [Convex permissions](https://docs.convex.dev/team-management/role-actions#data-plane-and-runtime).

- `deployment:deploy` publishes the backend.
- `deployment:functions:runInternalQueries` lets the uploader resolve the hosting component and read its manifest.
- `deployment:functions:runInternalMutations` lets the uploader stage files and publish the new manifest.

If the backend succeeds but the hosting step reports denied access, check the key's permissions, update the repository secret, then rerun the workflow. Until publication succeeds, the site continues serving the last published frontend.

The optional repository variable `VITE_SENTRY_DSN` enables Sentry at build time. Configure provider keys separately on the production Convex deployment.

## Troubleshooting

| Symptom                       | What to check                                                                                                                                                    |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Invite** is missing         | Confirm Vite loaded `VITE_CONVEX_URL` and restart it after environment changes. For Little Interlude, publish the catalog with `importer:sync`.                  |
| A friend sees the wrong store | Copy a fresh link using **Invite**. Keep the query string and the full `#visit=…` fragment. Legacy links containing only a visit fragment open Little Interlude. |
| Replies sound scripted        | Check the OpenAI key and service limits on the connected Convex deployment. For Little Interlude, check that product indexing has finished.                      |
| Voice input fails             | Use HTTPS or localhost, allow microphone access, and verify the AssemblyAI key. Typed questions still work.                                                      |
| Checkout is simulated         | Open Stillweather at `/` for the Shopify flow. Little Interlude is a mock store.                                                                                 |

## Project notes and credits

Built for Build Break. See the [hackathon log](hackathon.md) for development history and integration notes. The [project specification](SPEC.md) and [data model notes](DATA_MODEL.md) describe the original design. The current implementation is in [src](src) and [convex](convex).

The project is licensed under [Apache 2.0](LICENSE.txt). See [asset credits](public/CREDITS.md) and [avatar license notices](public/people/LICENSE.txt) for third-party sources and terms.
