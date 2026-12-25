import { rootOptions } from "./sentry";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import "./index.css";
import App, { ConnectedStore } from "./App.tsx";

import { interlude } from "./store/campaign";

const url = import.meta.env.VITE_CONVEX_URL as string | undefined;
const convex = url ? new ConvexReactClient(url) : null;
createRoot(document.getElementById("root")!, rootOptions).render(
  <StrictMode>
    {convex ? (
      <ConvexProvider client={convex}>
        <ConnectedStore />
      </ConvexProvider>
    ) : (
      <App store={interlude} />
    )}
  </StrictMode>,
);
