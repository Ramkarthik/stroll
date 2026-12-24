# Stroll concept review

## What Phase 0 should tell us

Can a shopper discover a product they would have missed in a grid and still find a familiar item quickly? A beauty boutique gives us a useful test. A shopper picking a fragrance gift might enjoy wandering between collections. Someone replacing an empty cleanser probably wants a direct path to the exact name, size and price. Keep both journeys available from the entrance.

The most promising part of the idea is connecting recommendations to a physical place. Ask a floor advisor for a floral fragrance under $100. The advisor suggests Rose Muse and offers a route to the Fragrance table. Watch whether shoppers can find the right tester once they arrive.

## Decisions in this prototype

- **Start in the shop.** The third-person camera starts just inside the entrance. Switch to first person for a closer look at testers or open the overhead map to see all four collections. Each view keeps the same shopper position. The optional avatar defaults to “Prefer not to say.” An avatar change is local to the session and has no bearing on the products shown.
- **Give each interaction a clear target.** Select a group of testers on a table to inspect the item. Select the table base, wall shelving or a section label to see a collection. The Products panel offers name search, category filters and a route to either side of a display.
- **Use staff as landmarks.** Burgundy uniforms identify the floor team and cashiers. Customers cycle between the displays and registers. All people are simulated locally. A later version should clearly distinguish simulated visitors, automated assistants and any live human staff. Avoid implying that simulated activity represents real purchases.
- **Keep the first catalog small.** Lumière Beauty, its 16 products, USD prices and packaging are fictional. The wall portrait is [a photograph by Mike Murray on Pexels](https://www.pexels.com/photo/a-woman-with-a-skin-care-product-on-her-face-6925487/).

## Where the experience can fail

| Risk | What to watch for | Design response |
| --- | --- | --- |
| Navigation takes over the shopping task | The shopper spends more time moving the camera than looking at products. | Keep instant browsing and a one-click return to the overview. Test with people who have never played a 3D game. |
| Small bottles are hard to target | The wrong product opens, especially on a phone. | Keep grouped targets and category buttons. If errors persist, open a larger shelf view on the first tap. |
| An attractive room hides weak product information | People can find a serum but cannot decide whether to use it. | For a real catalog, prioritize ingredients, size, shade, warnings, availability and provenance. Preserve the shopper’s position when comparing products. |
| Staff set expectations the prototype cannot meet | A tester repeatedly clicks customers or the counter, or expects a live agent. | Check whether shoppers notice the speech bubbles over the two advisors and understand the scripted demo label. |
| Motion or device limitations exclude shoppers | People lose track of their avatar, feel uncomfortable or encounter slow rendering. | Keep the 2D catalog independently usable. Test touch, keyboard, reduced motion and lower-powered hardware before expanding the room. |
| A real catalog outgrows the floor plan | Hundreds of shades or variants produce an unreadable wall. | Curate a few representative testers per fixture. Show every variant in product details and every item in search. |

## Suggested first usability session

Run these tasks in a browser without explaining the controls. Alternate which of the first two tasks comes first. Use the same items in the grid and the 3D view so differences in product quality do not determine the result.

1. **Replenishment.** Find Cloud Milk Cleanser and report its price and size. Check for $28 and 150 ml. Record time to the correct item, wrong selections and whether the shopper used search.
2. **Discovery.** Choose a fragrance gift under $100 and explain the choice. Observe which notes the shopper compares and whether the room helped them find another candidate.
3. **Orientation.** Walk from Makeup to Haircare, inspect a tester, rotate the store and restore the overview. Note missed taps, moments of disorientation and requests for help.
4. **Expectations.** Ask who the people are, which ones could help and what would happen at the counter. Listen for confusion between simulated activity and live shoppers.

Treat time spent in the store as ambiguous. A longer visit could mean interest or confusion. Look for correct choices, independent task completion, useful discoveries and whether the shopper would choose this view again. These are proposed tests. Browser automation checks mechanics and cannot establish shopping value.

## After Phase 0

1. **Extend the guided journey.** Use the recommended product ID to highlight the exact tester and offer “Follow” and “View product.” Check whether shoppers would prefer to follow the advisor or keep the direct route to the display.
2. **Connect one merchant.** Use Convex for a store-scoped catalog, layout and brand configuration. Keep a stable mapping from a shelf slot to a Shopify product and variant. Separate the initial import from refreshes so cached styling can load quickly while prices and availability stay current. Use Anchor Browser only for approved supplementary content that is missing from the catalog.
3. **Complete the purchase handoff.** Validate the selected variant, quantity, price and stock again before sending a shopper to the merchant’s checkout. Preserve the bag and show a recovery path if the handoff fails.
4. **Add voice and diagnostics once the text flow works.** Make microphone use explicit, keep typing available and plan for speech recognition errors. Use AssemblyAI for transcription. Decide separately how spoken replies should be provided. Use Sentry for load, rendering and checkout failures without attaching raw conversations or personal skin concerns.

## Running the prototype

Run `npm run dev` with local dependencies installed. No deployment or credentials are needed. The existing optional Convex client in `src/main.tsx` is unchanged. The store reads `src/catalog.json` and makes no backend calls. The 3D view requires WebGL 2. The catalog remains available if WebGL fails to initialize. See [asset credits](public/CREDITS.md) for the people, motion capture, textures and photography.

Use WASD, the arrow keys or a click on the floor to move. In first and third person, the camera follows your direction through turns. A and D turn left and right, S turns around and W continues forward. Drag to look around. The overhead map keeps its own orientation. The three view buttons switch between third person, first person and the store map. The glass doors open when you approach. Movement ends at the entrance mat. The outdoor street is a panorama.

Click Aisha, Kenji or their speech bubbles. Press E or use **Ask a rep** to reach the nearest advisor. From a product, **Ask help** starts with that item in context. Try **I'm buying a gift** → **Floral** → **Walk to Fragrance**. Escape ends the conversation and restores the previous view. Each conversation runs locally and resets when closed. Typed questions use simple keyword rules in `src/store/advisor.ts`, so the suggested replies are the most reliable way to explore the script.

Run `npm test` on Node 22.13 or newer for the advisor, catalog and navigation tests. Use `npm run lint` and `npm run build` for static checks and the production build. The current tables have four tester groups per category. The tests flag changes to that assumption.
