import type * as Sentry from "@sentry/react";

// Errors can contain advisor input, and URLs can contain campaign data.
// Keep stack locations for grouping without sending arbitrary error text.
export function filterEvent(event: Sentry.ErrorEvent): Sentry.ErrorEvent {
  const area = event.tags?.area;
  const label =
    area === "checkout"
      ? "Checkout navigation failed"
      : area === "load"
        ? "Store module failed to load"
        : "Application error";
  return {
    type: event.type,
    event_id: event.event_id,
    timestamp: event.timestamp,
    environment: event.environment,
    release: event.release,
    platform: event.platform,
    level: event.level,
    sdk: event.sdk,
    tags: { area: area === "checkout" || area === "load" ? area : "app" },
    exception: {
      values: event.exception?.values?.map(
        ({ type, stacktrace, mechanism }) => ({
          type:
            type &&
            /^(Type|Range|Reference|Syntax|URI|Eval|Aggregate)?Error$/.test(
              type,
            )
              ? type
              : "Error",
          value: label,
          mechanism: mechanism && {
            type: mechanism.type,
            handled: mechanism.handled,
          },
          stacktrace: stacktrace && {
            frames: stacktrace.frames?.map(
              ({ filename, function: fn, lineno, colno, in_app }) => ({
                filename: filename?.split(/[?#]/)[0],
                function: fn,
                lineno,
                colno,
                in_app,
              }),
            ),
          },
        }),
      ) ?? [{ type: "Error", value: label }],
    },
  };
}
