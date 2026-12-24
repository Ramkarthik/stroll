# Hackathon log

- **Project:** Stroll
- **Event:** Build Break
- **What it does:** Shoppers can select a tea tin on a virtual shelf to see its price and description.
- **Live app:** not deployed
- **Repo:** none
- **Frontend:** not deployed
- **Convex deployment:** not deployed
- **Components:** none
- **Partner stack:** convex
- **Convex features:** schema (empty)
- **Auth:** none
- **AI models:** none
- **Started:** 2026-12-24T19:09:55Z
- **Last updated:** 2026-12-24T19:10:32Z

## Partner evidence

- **Convex:** Defined an empty schema and wired the React client to run only when `VITE_CONVEX_URL` is set (`convex/schema.ts`, `src/main.tsx`).

## Log

### 2026-12-24
Built a sample shelf in React and TypeScript. Shoppers can pick from three teas and see the price and tasting notes (`src/App.tsx`, `src/catalog.json`).
The catalog loads from local JSON, so the preview runs without a Convex deployment.
Dates are estimates from local file modification times because there is no Git history.
