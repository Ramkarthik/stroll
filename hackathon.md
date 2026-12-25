# Hackathon log

- **Project:** Stroll
- **Event:** Build Break
- **What it does:** Shoppers explore 30 products in a 3D beauty store, ask scripted advisors for directions and build a cart for Shopify checkout.
- **Live app:** not deployed
- **Repo:** none
- **Frontend:** not deployed
- **Convex deployment:** unknown
- **Components:** none
- **Partner stack:** convex
- **Convex features:** schema, tables, indexes, queries, mutations, actions, file storage, realtime queries
- **Auth:** none
- **AI models:** none
- **Started:** 2026-12-24T20:15:51Z
- **Last updated:** 2026-12-25T05:35:43Z

## Partner evidence

- **Convex:** An internal action imports products and caches images in File Storage. Mutations update five indexed tables. React subscribes to the storefront query when configured and otherwise loads the local demo (`convex/schema.ts`, `convex/importer.ts`, `convex/catalog.ts`, `src/main.tsx`, `src/App.tsx`).

## Log

### 2026-12-24
Built a sample shelf in React and TypeScript. Shoppers can pick from three teas and see the price and tasting notes (`src/App.tsx`, `src/catalog.json`).
The catalog loads from local JSON, so the preview runs without a Convex deployment.
This entry predates the first Git commit. Its date comes from local file modification times.

### 2026-12-24 - a50ca17
Built a walkable 3D beauty boutique with a camera that follows turns, an overhead map and 16 products across four collections (`src/store/World.tsx`, `src/store/steering.ts`, `src/catalog.json`).
Added two animated advisors. Shoppers can ask about a product, compare prices and walk to the recommended display (`src/App.tsx`, `src/Conversation.tsx`, `src/store/people.ts`).
The replies use a local script. Added tests for product directions, budgets and unavailable items (`src/store/advisor.ts`, `tests/advisor.test.mjs`).

### 2026-12-25 - working tree
Imported 10 products each from Skincare, Wellness and Makeup. A Convex action caches product and variant photos, and a mutation publishes the catalog and shelf positions together (`convex/osmosis.ts`, `convex/importer.ts`, `convex/catalog.ts`).
The camera moves closer when shoppers face a nearby shelf or table and pulls back as they leave. They can select a product photo to see details (`src/store/displayView.ts`, `src/store/World.tsx`, `src/store/interior.ts`).
Shoppers can save sizes and shades in a local cart. Checkout builds a Shopify cart link with the selected variants and quantities (`src/useCart.ts`, `src/store/cart.ts`, `src/Cart.tsx`).
