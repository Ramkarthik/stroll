import * as Sentry from "@sentry/react";
import { filterEvent } from "./sentryEvent";

const dsn = import.meta.env.VITE_SENTRY_DSN?.trim();
if (dsn) {
  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    maxBreadcrumbs: 0,
    beforeSend: filterEvent,
  });
  window.addEventListener("vite:preloadError", (event) => {
    Sentry.captureException(event.payload, { tags: { area: "load" } });
  });
}

export const rootOptions = dsn
  ? {
      onCaughtError: Sentry.reactErrorHandler(console.error),
      onUncaughtError: Sentry.reactErrorHandler(),
      onRecoverableError: Sentry.reactErrorHandler(console.warn),
    }
  : undefined;

export function reportCheckoutError(error: unknown) {
  if (dsn) Sentry.captureException(error, { tags: { area: "checkout" } });
}
