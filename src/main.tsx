import { rootOptions } from "./sentry";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import "./index.css";
import App, { ConnectedStore } from "./App.tsx";

import { stillweather } from "./store/stillweather";
import { interlude } from "./store/campaign";

const url = import.meta.env.VITE_CONVEX_URL as string | undefined;
const params = new URLSearchParams(location.search);
const useInterlude =
  params.get("store") === "interlude" ||
  params.has("campaign") ||
  params.has("studio") ||
  location.hash.startsWith("#visit=");
const convex = url ? new ConvexReactClient(url) : null;
createRoot(document.getElementById("root")!, rootOptions).render(
  <StrictMode>
    {convex ? (
      <ConvexProvider client={convex}>
        <ConnectedStore snapshot={useInterlude ? undefined : stillweather} />
      </ConvexProvider>
    ) : (
      <App store={useInterlude ? interlude : stillweather} />
    )}
  </StrictMode>,
);
