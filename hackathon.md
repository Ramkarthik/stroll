# Hackathon log

- **Project:** Stroll
- **Event:** Build Break
- **What it does:** Shoppers explore a 3D beauty store, ask advisors by text or voice to build a routine around a product, and open Shopify checkout from chat.
- **Live app:** https://trystroll.pages.dev/
- **Repo:** https://github.com/Ramkarthik/stroll
- **Frontend:** Other (Cloudflare Pages)
- **Convex deployment:** https://earnest-goose-601.convex.cloud
- **Components:** none
- **Partner stack:** convex, assemblyai, sentry
- **Convex features:** schema, tables, indexes, queries, mutations, actions, file storage, realtime queries, scheduled functions, vector search
- **Auth:** Other (shared preview access via a Cloudflare Pages Worker)
- **AI models:** gpt-6-luna, text-embedding-3-small, universal-3-6-pro
- **Started:** 2026-12-24T20:15:51Z
- **Last updated:** 2026-12-27T11:07:23Z

## Partner evidence

- **Convex:** Advisor actions use the open conversation and Stillweather catalog to plan and validate routines. Little Interlude uses a live catalog, cached images, vector search and shared visits (`convex/advisor.ts`, `convex/lib/shopping.ts`, `convex/lib/skincare.ts`, `convex/catalog.ts`, `convex/importer.ts`, `convex/ai.ts`, `convex/visits.ts`).
- **AssemblyAI:** Optional voice actions transcribe questions and synthesize advisor replies when the API key is configured (`convex/voice.ts`, `src/useVoice.ts`).
- **Sentry:** When configured, Sentry reports browser, React and module loading errors. The event filter strips raw error messages and URL queries (`src/main.tsx`, `src/sentry.ts`, `src/sentryEvent.ts`).

## Log

### 2026-12-24
Built a sample shelf in React and TypeScript. Shoppers can pick from three teas and see the price and tasting notes (`src/App.tsx`, `src/catalog.json`).
The catalog loads from local JSON, so the preview runs without a Convex deployment.
This entry predates the first Git commit. Its date comes from local file modification times.

### 2026-12-24 - a50ca17
Built a walkable 3D beauty boutique with a camera that follows turns, an overhead map and 16 products across four collections (`src/store/World.tsx`, `src/store/steering.ts`, `src/catalog.json`).
Added two animated advisors. Shoppers can ask about a product, compare prices and walk to the recommended display (`src/App.tsx`, `src/Conversation.tsx`, `src/store/people.ts`).
The replies use a local script. Added tests for product directions, budgets and unavailable items (`src/store/advisor.ts`, `tests/advisor.test.mjs`).

### 2026-12-25 - 2a3dad9
Imported Little Interlude’s mock catalog. A Convex action caches product and variant photos, and a mutation publishes the catalog and shelf positions together (`convex/shop.ts`, `convex/importer.ts`, `convex/catalog.ts`).
The camera moves closer when shoppers face a nearby shelf or table and pulls back as they leave. They can select a product photo to see details (`src/store/displayView.ts`, `src/store/World.tsx`, `src/store/interior.ts`).
Shoppers can save sizes and shades in a local cart. Demo checkout clears the cart without placing an order (`src/useCart.ts`, `src/store/cart.ts`, `src/Cart.tsx`).

### 2026-12-25 - 0d7eddb
Shoppers can build and revise routines with an advisor. When configured, Convex actions use vector search to find products and generate replies from catalog details (`convex/advisor.ts`, `convex/models.ts`, `src/store/routines.ts`).
Added optional AssemblyAI voice input and spoken replies alongside typed chat (`convex/voice.ts`, `src/useVoice.ts`).
Merchants can share a featured collection by URL without changing the main store (`src/CampaignStudio.tsx`, `src/store/campaign.ts`).
Added optional Sentry error reporting and tested that shopper input stays out of the event payload (`src/sentry.ts`, `src/sentryEvent.ts`, `tests/sentry.test.mjs`).

### 2026-12-27 - a7672a6
Shoppers can invite friends to Little Interlude and see where they move and what they view. Convex keeps visits in sync and expires inactive visitors (`6c8ceaf`, `src/SharedVisit.tsx`, `convex/visits.ts`).
Added a Stillweather preview at `?store=stillweather` with 20 products. Advisors use that catalog for text and voice questions (`src/main.tsx`, `src/stillweather.json`, `convex/advisor.ts`, `convex/voice.ts`).
Stillweather sends selected variants and quantities to the Shopify cart. Added tests for cart links and unavailable items (`src/store/cart.ts`, `tests/shopify-cart.test.mjs`).

### 2026-12-27 - 2ce9aa8
Stillweather now opens by default behind a shared preview gate. Little Interlude remains available at `?store=interlude` (`public/_worker.js`, `src/main.tsx`).
Advisors use earlier questions, replies and product cards to answer follow-ups. Convex and the local catalog fallback share rules for building morning and evening routines around the selected product (`src/store/advisor.ts`, `convex/lib/skincare.ts`, `src/store/routines.ts`).
Shoppers can add missing routine items in one tap or open a Shopify checkout link for one product or the full routine. Existing quantities carry over and unrelated items stay in the saved cart (`src/Conversation.tsx`, `src/store/cart.ts`, `tests/shopify-cart.test.mjs`).
Pushes to `main` run tests, build the frontend, deploy Convex functions and publish to Cloudflare Pages (`.github/workflows/pages.yml`).

### 2026-12-27 - 37af629
Switched advisor replies and spoken summaries to GPT-6 Luna with reasoning effort set to `none` (`convex/advisor.ts`, `convex/models.ts`).
Product search still uses `text-embedding-3-small` (`convex/ai.ts`, `convex/models.ts`).
