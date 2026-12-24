import assert from "node:assert/strict";
import test from "node:test";
import { Steering } from "../src/store/steering.ts";

const start = 0.375;
function close(actual, expected) {
  assert.ok(
    Math.abs(actual - expected) < 0.001,
    `${actual} should be near ${expected}`,
  );
}

test("holding a movement key turns once and forward keeps the new direction", () => {
  for (const [right, forward, turn] of [
    [1, 0, -Math.PI / 2],
    [-1, 0, Math.PI / 2],
    [0, -1, -Math.PI],
    [1, 1, -Math.PI / 4],
  ]) {
    const view = new Steering(start);
    for (let frame = 0; frame < 120; frame++) {
      view.steer(right, forward);
      view.advance(1 / 60);
    }
    close(view.angle, start + turn);
    view.steer(0, 1);
    close(view.heading, start + turn);
  }
});

test("staggered diagonal key presses use one reference direction", () => {
  const view = new Steering(start);
  view.steer(1, 0);
  view.steer(1, 1);
  close(view.heading, start - Math.PI / 4);
  view.steer(1, 0);
  close(view.heading, start - Math.PI / 2);
  view.release();
  view.steer(1, 0);
  close(view.heading, start - Math.PI);
});

test("following a walking route eases through the nearest angle across the wrap", () => {
  const view = new Steering(Math.PI - 0.1);
  view.face(0.1);
  const first = view.advance(1 / 60);
  assert.ok(first > Math.PI - 0.1 && first < Math.PI + 0.1);
  for (let i = 0; i < 60; i++) view.advance(1 / 60);
  close(view.angle, Math.PI + 0.1);
});

test("manual look overrides route following while dragging and stays put at rest", () => {
  const view = new Steering(start);
  view.looking = true;
  view.heading = 1.25;
  view.face(Math.PI);
  view.looking = false;
  view.steer(0, 0);
  close(view.heading, 1.25);
  view.face(Math.PI);
  close(view.heading, 0);
});
