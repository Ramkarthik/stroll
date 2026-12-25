import assert from "node:assert/strict";
import test from "node:test";
import * as Sentry from "@sentry/react";
import { filterEvent } from "../src/sentryEvent.ts";

test("Sentry keeps checkout stack locations without shopper data", async () => {
  const envelopes = [];
  const client = Sentry.init({
    dsn: "https://public@example.invalid/1",
    beforeSend: filterEvent,
    transport: () => ({
      send: async (envelope) => {
        envelopes.push(envelope);
        return { statusCode: 200 };
      },
      flush: async () => true,
    }),
  });
  try {
    const error = new TypeError("private-input");
    error.stack =
      "TypeError: private-input\n    at checkout (https://example.org/app.js?private-input:12:5)";
    Sentry.captureException(error, {
      tags: { area: "checkout", concern: "private-input" },
      extra: { conversation: "private-input" },
      user: { email: "private-input@example.org" },
    });
    await client.flush(1000);
    assert.doesNotMatch(JSON.stringify(envelopes), /private-input/);
    const event = envelopes
      .flatMap(([, items]) => items)
      .find(([header]) => header.type === "event")[1];
    assert.equal(event.tags.area, "checkout");
    const exception = event.exception.values[0];
    assert.equal(exception.type, "TypeError");
    assert.equal(
      exception.stacktrace.frames[0].filename,
      "https://example.org/app.js",
    );
    assert.equal(exception.stacktrace.frames[0].lineno, 12);
  } finally {
    await client.close();
  }
});
