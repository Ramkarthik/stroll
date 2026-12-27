/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as advisor from "../advisor.js";
import type * as ai from "../ai.js";
import type * as catalog from "../catalog.js";
import type * as importer from "../importer.js";
import type * as lib_shopping from "../lib/shopping.js";
import type * as lib_skincare from "../lib/skincare.js";
import type * as lib_stillweather from "../lib/stillweather.js";
import type * as models from "../models.js";
import type * as shop from "../shop.js";
import type * as visits from "../visits.js";
import type * as voice from "../voice.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  advisor: typeof advisor;
  ai: typeof ai;
  catalog: typeof catalog;
  importer: typeof importer;
  "lib/shopping": typeof lib_shopping;
  "lib/skincare": typeof lib_skincare;
  "lib/stillweather": typeof lib_stillweather;
  models: typeof models;
  shop: typeof shop;
  visits: typeof visits;
  voice: typeof voice;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  staticHosting: import("@convex-dev/static-hosting/_generated/component.js").ComponentApi<"staticHosting">;
};
